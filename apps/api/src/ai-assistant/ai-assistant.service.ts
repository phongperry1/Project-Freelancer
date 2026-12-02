import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../prisma/prisma.service.js';
import { YouTubeTranscriptService } from './youtube-transcript.service.js';

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    message?: string;
    code?: number;
    status?: string;
  };
}

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);
  private readonly weaknessCache = new Map<
    string,
    { signature: string; cachedAt: number; payload: unknown }
  >();
  private static readonly WEAKNESS_CACHE_TTL_MS = 15 * 60_000;
  private static readonly UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly youtubeTranscriptService: YouTubeTranscriptService,
  ) {}

  private async ensureStudentEnrolled(courseId: string, studentId: string): Promise<void> {
    const enrollment = await this.prisma.courseEnrollment.findUnique({
      where: {
        courseId_studentId: {
          courseId,
          studentId,
        },
      },
      select: {
        courseId: true,
        course: { select: { status: true } },
      },
    });

    if (!enrollment || enrollment.course.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Bạn cần ghi danh vào khóa học đang hoạt động để sử dụng Trợ lý Gia sư AI.',
      );
    }
  }

  private async verifyEnrolledLesson(
    courseId: string,
    lessonId: string,
    studentId: string,
  ): Promise<{ id: string; title: string }> {
    const [, lesson] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.prisma.lesson.findFirst({
        where: { id: lessonId, chapter: { courseId } },
        select: { id: true, title: true },
      }),
    ]);

    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học tương ứng trong khóa học.');
    }

    return lesson;
  }

  async getLessonAiSessions(courseId: string, lessonId: string, studentId: string) {
    const [, lesson, messages] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.prisma.lesson.findFirst({
        where: { id: lessonId, chapter: { courseId } },
        select: { id: true, title: true },
      }),
      this.prisma.aiHistory.findMany({
        where: { studentId, lessonId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          sessionId: true,
          question: true,
          createdAt: true,
        },
      }),
    ]);

    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học tương ứng.');
    }

    const sessionMap = new Map<
      string,
      {
        sessionId: string;
        title: string;
        createdAt: Date;
        updatedAt: Date;
        messageCount: number;
      }
    >();

    for (const msg of messages) {
      const sId = msg.sessionId || 'legacy_session';
      if (!sessionMap.has(sId)) {
        sessionMap.set(sId, {
          sessionId: sId,
          title: msg.question.length > 55 ? `${msg.question.slice(0, 55)}...` : msg.question,
          createdAt: msg.createdAt,
          updatedAt: msg.createdAt,
          messageCount: 1,
        });
      } else {
        const existing = sessionMap.get(sId)!;
        existing.messageCount += 1;
        if (msg.createdAt < existing.createdAt) {
          existing.createdAt = msg.createdAt;
          existing.title =
            msg.question.length > 55 ? `${msg.question.slice(0, 55)}...` : msg.question;
        }
      }
    }

    const sessions = Array.from(sessionMap.values()).sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
    );

    return {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      totalSessions: sessions.length,
      sessions,
    };
  }

  async getLessonAiHistory(
    courseId: string,
    lessonId: string,
    studentId: string,
    sessionId?: string,
  ) {
    const lesson = await this.verifyEnrolledLesson(courseId, lessonId, studentId);

    let targetSessionId = sessionId;

    if (!targetSessionId) {
      const latestMsg = await this.prisma.aiHistory.findFirst({
        where: { studentId, lessonId },
        orderBy: { createdAt: 'desc' },
        select: { sessionId: true },
      });
      targetSessionId = latestMsg?.sessionId || undefined;
    }

    const whereClause: {
      studentId: string;
      lessonId: string;
      sessionId?: string | null;
    } = {
      studentId,
      lessonId,
    };

    if (targetSessionId) {
      if (targetSessionId === 'legacy_session') {
        whereClause.sessionId = null;
      } else {
        whereClause.sessionId = targetSessionId;
      }
    }

    const history = await this.prisma.aiHistory.findMany({
      where: whereClause,
      orderBy: {
        createdAt: 'asc',
      },
      select: {
        id: true,
        sessionId: true,
        question: true,
        answer: true,
        createdAt: true,
      },
    });

    return {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      activeSessionId: targetSessionId || null,
      totalMessages: history.length,
      history,
    };
  }

  async deleteLessonAiSession(
    courseId: string,
    lessonId: string,
    studentId: string,
    sessionId: string,
  ) {
    await this.verifyEnrolledLesson(courseId, lessonId, studentId);

    await this.prisma.aiHistory.deleteMany({
      where: {
        studentId,
        lessonId,
        sessionId: sessionId === 'legacy_session' ? null : sessionId,
      },
    });

    return {
      success: true,
      message: 'Đã xóa đoạn chat thành công.',
    };
  }

  async clearLessonAiHistory(courseId: string, lessonId: string, studentId: string) {
    await this.verifyEnrolledLesson(courseId, lessonId, studentId);

    await this.prisma.aiHistory.deleteMany({
      where: {
        studentId,
        lessonId,
      },
    });

    return {
      success: true,
      message: 'Đã xóa toàn bộ lịch sử đoạn chat bài học thành công.',
    };
  }

  async askAiAssistant(
    courseId: string,
    lessonId: string,
    studentId: string,
    question: string,
    sessionId?: string,
  ) {
    const [, lesson] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.prisma.lesson.findFirst({
        where: { id: lessonId, chapter: { courseId } },
        include: {
          chapter: {
            include: {
              course: {
                select: {
                  id: true,
                  title: true,
                  grade: true,
                },
              },
            },
          },
        },
      }),
    ]);

    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học tương ứng trong khóa học.');
    }

    const effectiveSessionId = sessionId?.trim() || `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const [videoTranscript, recentHistory] = await Promise.all([
      lesson.videoUrl
        ? this.youtubeTranscriptService.fetchTranscript(lesson.videoUrl).catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.warn(`Lỗi khi trích xuất phụ đề video: ${msg}`);
            return null;
          })
        : Promise.resolve(null),
      this.prisma.aiHistory.findMany({
        where: {
          studentId,
          lessonId,
          sessionId: effectiveSessionId,
        },
        orderBy: { createdAt: 'desc' },
        take: 4,
        select: {
          question: true,
          answer: true,
        },
      }),
    ]);
    const chronologicalHistory = recentHistory.reverse();

    const answer = await this.generateAnswer({
      courseTitle: lesson.chapter.course.title,
      grade: lesson.chapter.course.grade,
      chapterTitle: lesson.chapter.title,
      lessonTitle: lesson.title,
      lessonContent: lesson.content || '',
      videoTranscript,
      question: question.trim(),
      history: chronologicalHistory,
    });

    const savedRecord = await this.prisma.aiHistory.create({
      data: {
        studentId,
        lessonId,
        sessionId: effectiveSessionId,
        question: question.trim(),
        answer,
      },
      select: {
        id: true,
        sessionId: true,
        question: true,
        answer: true,
        createdAt: true,
      },
    });

    return savedRecord;
  }

  private async generateAnswer(context: {
    courseTitle: string;
    grade: string;
    chapterTitle: string;
    lessonTitle: string;
    lessonContent: string;
    videoTranscript?: string | null;
    question: string;
    history: Array<{ question: string; answer: string }>;
  }): Promise<string> {
    const systemPrompt = this.buildPedagogicalPrompt(context);
    const llmReply = await this.generateWithLlm(systemPrompt, context.question);
    if (llmReply) {
      return llmReply;
    }
    return this.generateSmartPedagogicalFallback(context);
  }

  private async generateWithLlm(
    systemPrompt: string,
    userPrompt: string,
    options?: { timeoutMs?: number; maxModelsPerProvider?: number; maxTokens?: number },
  ): Promise<string | null> {
    const groqApiKey = this.configService.get<string>('GROQ_API_KEY')?.trim();
    const geminiApiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();

    if (groqApiKey) {
      try {
        const groqText = await this.callGroqApi(groqApiKey, systemPrompt, userPrompt, options);
        if (groqText && groqText.trim().length > 0) {
          return groqText.trim();
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Groq API gặp sự cố: ${msg}. Đang chuyển tiếp sang Gemini...`);
      }
    }

    if (geminiApiKey) {
      const configuredModel =
        this.configService.get<string>('GEMINI_MODEL')?.trim() || 'gemini-flash-lite-latest';

      const allModels = [
        'gemini-flash-lite-latest',
        configuredModel,
        'gemini-3-flash-preview',
        'gemini-3.5-flash-lite',
      ].filter((m, i, arr) => arr.indexOf(m) === i);
      const modelsToTry =
        options?.maxModelsPerProvider && options.maxModelsPerProvider > 0
          ? allModels.slice(0, options.maxModelsPerProvider)
          : allModels;

      for (const model of modelsToTry) {
        try {
          const text = await this.callGeminiApi(model, geminiApiKey, systemPrompt, userPrompt, options);
          if (text && text.trim().length > 0) {
            return text.trim();
          }
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : String(err);
          this.logger.warn(`Thử nghiệm model ${model} thất bại: ${errMsg}. Đang chuyển model tiếp theo...`);
        }
      }
    }

    return null;
  }

  private async callGroqApi(
    apiKey: string,
    systemInstruction: string,
    userQuestion: string,
    options?: { timeoutMs?: number; maxModelsPerProvider?: number; maxTokens?: number },
  ): Promise<string | null> {
    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const configuredModel =
      this.configService.get<string>('GROQ_MODEL')?.trim() || 'openai/gpt-oss-120b';

    const allModels = [
      configuredModel,
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
    ].filter((m, i, arr) => arr.indexOf(m) === i);
    const modelsToTry =
      options?.maxModelsPerProvider && options.maxModelsPerProvider > 0
        ? allModels.slice(0, options.maxModelsPerProvider)
        : allModels;

    for (const model of modelsToTry) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: userQuestion },
            ],
            temperature: 0.25,
            max_tokens: options?.maxTokens ?? 2000,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          const data = (await response.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = data.choices?.[0]?.message?.content;
          if (content && content.trim().length > 0) {
            return content.trim();
          }
        } else {
          const errorData = (await response.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          this.logger.warn(`Model Groq ${model} phản hồi lỗi: ${errorData.error?.message || response.statusText}`);
        }
      } catch (err: unknown) {
        clearTimeout(timeout);
        this.logger.warn(`Lỗi khi gọi model Groq ${model}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return null;
  }

  private async callGeminiApi(
    model: string,
    apiKey: string,
    systemInstruction: string,
    userQuestion: string,
    options?: { timeoutMs?: number; maxTokens?: number },
  ): Promise<string | null> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const body = {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userQuestion }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        topP: 0.95,
        maxOutputTokens: options?.maxTokens ?? 2500,
      },
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 6000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as GeminiGenerateContentResponse;
        const msg = errorData.error?.message || `HTTP ${response.status} ${response.statusText}`;
        throw new Error(msg);
      }

      const data = (await response.json()) as GeminiGenerateContentResponse;
      const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      return candidateText || null;
    } finally {
      clearTimeout(timeout);
    }
  }

  private buildPedagogicalPrompt(context: {
    courseTitle: string;
    grade: string;
    chapterTitle: string;
    lessonTitle: string;
    lessonContent: string;
    videoTranscript?: string | null;
    history: Array<{ question: string; answer: string }>;
  }): string {
    const historyText =
      context.history.length > 0
        ? context.history
            .map((h, i) => `Lượt ${i + 1}:\n- Học sinh: ${h.question}\n- Gia sư AI: ${h.answer}`)
            .join('\n\n')
        : 'Chưa có lịch sử trò chuyện trước đó.';

    const sanitizedLessonContent = context.lessonContent
      ? context.lessonContent.slice(0, 1800)
      : 'Không có tài liệu văn bản bổ sung.';

    const transcriptSection = context.videoTranscript
      ? `\nTHÔNG TIN THAM KHẢO TỪ VIDEO BÀI GIẢNG (CHỈ DÙNG ĐỂ NẮM BỐI CẢNH NỘI DUNG, KHÔNG CHÉP NGUYÊN VĂN NẾU HỌC SINH KHÔNG HỎI):\n${context.videoTranscript.slice(0, 3000)}\n`
      : '\nBài học này chưa có phụ đề bóc tách từ video.\n';

    return `Bạn là "Gia sư AI TKU" - một người thầy uyên bác, ân cần, phương pháp sư phạm mẫu mực tại Hệ thống Giáo dục TKU.

NGỮ CẢNH BÀI HỌC HIỆN TẠI:
- Khóa học: ${context.courseTitle} (Khối ${context.grade})
- Chương: ${context.chapterTitle}
- Bài học: ${context.lessonTitle}
- Nội dung giáo án tóm tắt:
${sanitizedLessonContent}
${transcriptSection}
LỊCH SỬ ĐỐI THOẠI GẦN ĐÂY:
${historyText}

QUY TẮC BẮT BUỘC TUÂN THỦ (QUAN TRỌNG NHẤT):
1. TRẢ LỜI ĐÚNG TRỌNG TÂM - KHÔNG LAN MAN VỚ VẨN:
   - Học sinh hỏi gì thì trả lời thẳng vào câu hỏi đó, ngắn gọn, súc tích và chính xác.
   - NẾU HỌC SINH CHÀO HỎI XÃ GIAO (ví dụ: "xin chào", "hello", "hi", "chào thầy", "thầy ơi", "alo",...):
     -> Hãy chào lại học sinh một cách lịch sự, thân thiện và ngắn gọn (1-2 câu). Giới thiệu ngắn gọn rằng thầy là Gia sư AI đồng hành cùng bài học "${context.lessonTitle}", và hỏi xem em đang cần thầy hướng dẫn phần nào trong bài học này.
     -> TUYỆT ĐỐI KHÔNG tự ý tuôn ra toàn bộ bài giảng, KHÔNG in mốc thời gian hay chép transcript video khi học sinh chỉ đang chào hỏi!
   - NẾU HỌC SINH HỎI CÔNG THỨC: Trình bày các công thức trọng tâm của bài học, bọc chuẩn KaTeX ($...$).
   - NẾU HỌC SINH HỎI BÀI TẬP: Áp dụng phương pháp Socratic, gợi ý từng bước tư duy, không giải hộ từ A-Z.
   - NẾU HỌC SINH HỎI VỀ VIDEO: Trả lời theo nội dung video và mốc thời gian [MM:SS].
   - TUYỆT ĐỐI KHÔNG chép nguyên văn lời bài hát, tạp âm hay phụ đề thô từ video vào câu trả lời. Phụ đề video chỉ là tài liệu để thầy hiểu ngữ cảnh bài học.
   - Trả lời đúng chuyên môn bài giảng (nếu bài học là Vật lý như "Từ trường" thì trả lời kiến thức Vật lý, không trả lời sang Hóa học hay môn khác).

2. CHUẨN MỰC TRÌNH BÀY & LATEX (TỐI ƯU CÂU TRẢ LỜI RÕ RÀNG, DỄ TIẾP THU):
   - Bố cục thoáng, phân chia đề mục mạch lạc bằng Markdown (dùng '### ', '- ', '1.', '2.').
   - Dùng đường kẻ ngang '---' để tách các phần lớn (ví dụ giữa phần lý thuyết, bài tập minh họa và lưu ý tránh bẫy) để học sinh không bị rối mắt.
   - Khi hướng dẫn các bước giải bài tập:
     + Phải chia rõ từng bước trên từng dòng độc lập: **Bước 1: ...**, **Bước 2: ...**, **Bước 3: ...**.
     + Với các công thức tính toán hoặc bước thay số dài: ƯU TIÊN đặt ở dạng khối riêng $$ ... $$ trên dòng riêng biệt để công thức to rõ, sắc nét, học sinh nhìn vào nhận diện được ngay cấu trúc phân số và số mũ.
     + Chỉ dùng inline $...$ cho các đại lượng ngắn gọn (như $B$, $I$, $r$, $\\vec{F}$, $\\vec{B}$, đơn vị $\\text{T}$).
     + Đơn vị đo hoặc chú thích chữ bên trong công thức phải bọc trong \\text{...} (ví dụ: $5 \\times 10^{-5}\\text{ T}$, $I = 5\\text{ A}$).
   - Tránh viết văn bản thành một khối đặc dồn dập; luôn xuống dòng giữa các bước để người học cảm thấy dễ hiểu, chuẩn mực sư phạm.`;
  }

  private generateSmartPedagogicalFallback(context: {
    courseTitle: string;
    grade: string;
    chapterTitle: string;
    lessonTitle: string;
    lessonContent: string;
    videoTranscript?: string | null;
    question: string;
  }): string {
    const q = context.question.toLowerCase().trim();

    const greetings = ['xin chào', 'chào', 'chào thầy', 'hello', 'hi', 'hey', 'thầy ơi', 'alo', 'chào bạn', 'halo'];
    if (greetings.includes(q) || q.length <= 4) {
      return `Chào em! Thầy là **Gia sư AI TKU**, rất vui được đồng hành cùng em trong bài học **"${context.lessonTitle}"** (${context.courseTitle}).\n\nEm đang có thắc mắc hay gặp khó khăn ở phần nào trong bài học này không? Cứ nhắn cho thầy nhé!`;
    }

    if (
      q.includes('công thức') ||
      q.includes('tóm tắt') ||
      q.includes('trọng tâm') ||
      q.includes('lý thuyết')
    ) {
      return `### 💡 Kiến thức & công thức trọng tâm: "${context.lessonTitle}"\n\nChào em! Dưới đây là các điểm mấu chốt của bài học **"${context.lessonTitle}"** (${context.courseTitle}):\n\n1. **Khái niệm trọng tâm:** Nắm vững định nghĩa và bản chất của hiện tượng trong bài học.\n2. **Các công thức cần nhớ:** Ôn kỹ các biểu thức liên hệ và đơn vị chuẩn trong hệ SI.\n3. **Lưu ý:** Ghi nhớ điều kiện áp dụng của từng công thức để tránh nhầm lẫn khi giải bài tập.\n\n> 💬 Em cần thầy giải thích chi tiết hơn về công thức nào không?`;
    }

    if (q.includes('video') || q.includes('bài giảng') || q.includes('clip')) {
      if (context.videoTranscript) {
        const transcriptLines = context.videoTranscript.split('\n').filter((l) => l.trim().length > 0);
        const sampleLines = transcriptLines.slice(0, 6).join('\n');
        return `### 🎬 Nội dung nổi bật từ video bài học "${context.lessonTitle}":\n\`\`\`text\n${sampleLines}\n\`\`\`\n\nEm có thắc mắc ở đoạn nào trong video không, hãy nhắn cho thầy nhé!`;
      }
    }

    if (
      q.includes('bài tập') ||
      q.includes('cách giải') ||
      q.includes('hướng dẫn') ||
      q.includes('tính') ||
      q.includes('đáp án')
    ) {
      return `### 🔍 Hướng dẫn phương pháp giải bài tập: "${context.lessonTitle}"\n\nChào em! Để giải dạng bài này, em thực hiện theo 3 bước:\n\n1. **Tóm tắt dữ kiện:** Đổi đơn vị về chuẩn SI và xác định đại lượng cần tính.\n2. **Chọn công thức phù hợp:** Vận dụng các định luật và công thức của bài học "${context.lessonTitle}".\n3. **Biến đổi và tính toán:** Rút đại lượng cần tìm ra và thay số.\n\n> 💬 Em hãy gửi chi tiết đề bài hoặc câu hỏi cụ thể, thầy sẽ cùng em phân tích từng bước nhé!`;
    }

    return `Chào em! Thầy đã nhận được câu hỏi: **"${context.question}"** trong bài học **"${context.lessonTitle}"**.\n\nĐể thầy hỗ trợ em chính xác nhất, em có thể nêu rõ hơn phần em đang chưa hiểu hoặc gửi trực tiếp câu hỏi cụ thể vào đây nhé!`;
  }

  private canViewAssessmentScore(
    assignSettings: unknown,
    dueDate: Date | null,
    now: Date,
  ): boolean {
    if (!assignSettings || typeof assignSettings !== 'object' || Array.isArray(assignSettings)) {
      return true;
    }
    const obj = assignSettings as Record<string, unknown>;
    if (obj.showScoreImmediately === false) {
      return Boolean(dueDate && now >= dueDate);
    }
    return true;
  }

  /**
   * Phân tích "Điểm yếu cá nhân" của học sinh dựa trên lịch sử điểm thi & các câu trả lời sai thật
   */
  async analyzeStudentWeaknesses(
    studentId: string,
    courseId?: string,
    forceRefresh = false,
  ) {
    const normalizedCourseId =
      courseId && courseId !== 'ALL' && AiAssistantService.UUID_REGEX.test(courseId)
        ? courseId
        : undefined;

    const submissions = await this.prisma.assessmentSubmission.findMany({
      where: {
        studentId,
        submittedAt: { not: null },
        assessment: {
          course: { status: 'ACTIVE' },
          ...(normalizedCourseId ? { courseId: normalizedCourseId } : {}),
        },
      },
      orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
      take: 40,
      include: {
        assessment: {
          select: {
            id: true,
            title: true,
            type: true,
            dueDate: true,
            assignSettings: true,
            courseId: true,
            lessonId: true,
            course: { select: { id: true, title: true } },
            lesson: {
              select: {
                id: true,
                title: true,
                chapter: { select: { title: true } },
              },
            },
          },
        },
        answers: {
          select: {
            score: true,
            question: {
              select: {
                id: true,
                content: true,
                type: true,
                score: true,
              },
            },
          },
        },
      },
    });

    const now = new Date();
    const visibleSubmissions = submissions.filter((sub) =>
      this.canViewAssessmentScore(sub.assessment.assignSettings, sub.assessment.dueDate, now),
    );

    if (visibleSubmissions.length === 0) {
      return {
        hasData: false,
        generatedWithAi: false,
        summaryText:
          'Bạn chưa có lịch sử làm bài kiểm tra hoặc bài tập đã công bố điểm nào. Hãy hoàn thành ít nhất một bài luyện tập để AI phân tích điểm mạnh và lỗ hổng kiến thức nhé!',
        actionSteps: [
          'Vào khóa học đang theo học để xem video bài giảng và làm bài tập củng cố cuối bài.',
          'Sử dụng Flashcard trong phòng học để rèn phản xạ ghi nhớ kiến thức trọng tâm.',
        ],
        overallStats: {
          totalSubmissions: 0,
          averageScore: null,
          totalQuestionsAnswered: 0,
          totalWrongAnswers: 0,
        },
        weakTopics: [],
      };
    }

    type TopicBucket = {
      key: string;
      topicTitle: string;
      chapterTitle: string | null;
      courseId: string;
      courseTitle: string;
      lessonId: string | null;
      lessonTitle: string | null;
      assessmentId: string;
      assessmentTitle: string;
      wrongCount: number;
      totalQuestions: number;
      scores: number[];
      sampleMistakes: string[];
    };

    const topicMap = new Map<string, TopicBucket>();
    const allScores: number[] = [];
    let totalQuestionsAnswered = 0;
    let totalWrongAnswers = 0;

    for (const sub of visibleSubmissions) {
      const a = sub.assessment;
      const key = a.lessonId ? `lesson:${a.lessonId}` : `assessment:${a.id}`;
      let bucket = topicMap.get(key);
      if (!bucket) {
        bucket = {
          key,
          topicTitle: a.lesson?.title || a.title,
          chapterTitle: a.lesson?.chapter?.title || null,
          courseId: a.course.id,
          courseTitle: a.course.title,
          lessonId: a.lesson?.id || null,
          lessonTitle: a.lesson?.title || null,
          assessmentId: a.id,
          assessmentTitle: a.title,
          wrongCount: 0,
          totalQuestions: 0,
          scores: [],
          sampleMistakes: [],
        };
        topicMap.set(key, bucket);
      }

      // Chỉ đánh giá đúng/sai trên câu trắc nghiệm hoặc câu tự luận đã có nhận xét/chấm điểm của giảng viên
      const hasAnyGradableAnswer = sub.answers.some(
        (ans) =>
          ans.question.type !== 'TEXT' ||
          sub.feedback !== null ||
          (ans.score ?? 0) > 0,
      );
      if (typeof sub.score === 'number' && hasAnyGradableAnswer) {
        allScores.push(sub.score);
        bucket.scores.push(sub.score);
      }

      for (const ans of sub.answers) {
        const isGradedEssay =
          ans.question.type === 'TEXT' && (sub.feedback !== null || (ans.score ?? 0) > 0);
        if (ans.question.type === 'TEXT' && !isGradedEssay) {
          continue;
        }
        totalQuestionsAnswered += 1;
        bucket.totalQuestions += 1;
        const maxScore = ans.question.score > 0 ? ans.question.score : 1;
        const isWrong = (ans.score ?? 0) < maxScore - 0.001;
        if (isWrong) {
          totalWrongAnswers += 1;
          bucket.wrongCount += 1;
          const preview = ans.question.content.replace(/\s+/g, ' ').trim().slice(0, 120);
          if (bucket.sampleMistakes.length < 3 && !bucket.sampleMistakes.includes(preview)) {
            bucket.sampleMistakes.push(preview);
          }
        }
      }
    }

    const weakTopics = Array.from(topicMap.values())
      .filter((b) => b.wrongCount > 0)
      .map((b) => {
        const wrongRatePercent =
          b.totalQuestions > 0 ? Math.round((b.wrongCount / b.totalQuestions) * 100) : 0;
        const avgScore =
          b.scores.length > 0
            ? Math.round((b.scores.reduce((s, x) => s + x, 0) / b.scores.length) * 10) / 10
            : null;
        return {
          topicTitle: b.topicTitle,
          chapterTitle: b.chapterTitle,
          courseId: b.courseId,
          courseTitle: b.courseTitle,
          lessonId: b.lessonId,
          lessonTitle: b.lessonTitle,
          assessmentId: b.assessmentId,
          assessmentTitle: b.assessmentTitle,
          wrongCount: b.wrongCount,
          totalQuestions: b.totalQuestions,
          wrongRatePercent,
          averageScore: avgScore,
          sampleMistakes: b.sampleMistakes,
        };
      })
      .sort((a, b) => b.wrongCount - a.wrongCount || b.wrongRatePercent - a.wrongRatePercent)
      .slice(0, 5);

    const averageScore =
      allScores.length > 0
        ? Math.round((allScores.reduce((s, x) => s + x, 0) / allScores.length) * 10) / 10
        : null;

    const latestSub = visibleSubmissions[0];
    const cacheKey = `${studentId}:${normalizedCourseId ?? 'ALL'}`;
    const signature = [
      visibleSubmissions.length,
      latestSub?.id ?? '',
      latestSub?.submittedAt?.getTime() ?? 0,
      totalQuestionsAnswered,
      totalWrongAnswers,
      averageScore ?? 'null',
    ].join('|');

    const cached = this.weaknessCache.get(cacheKey);
    if (
      !forceRefresh &&
      cached &&
      cached.signature === signature &&
      Date.now() - cached.cachedAt < AiAssistantService.WEAKNESS_CACHE_TTL_MS
    ) {
      return cached.payload;
    }

    let summaryText = '';
    let actionSteps: string[] = [];
    let generatedWithAi = false;

    if (weakTopics.length === 0) {
      summaryText = `Xuất sắc! Qua ${visibleSubmissions.length} bài đã nộp (${totalQuestionsAnswered} câu hỏi), bạn chưa để sai câu nào.${averageScore !== null ? ` Điểm trung bình hiện tại đạt ${averageScore}/10.` : ''}`;
      actionSteps = [
        'Tiếp tục làm các đề kiểm tra nâng cao trong khóa học để giữ vững phong độ.',
        'Duy trì ôn nhanh Flashcards 3–5 phút mỗi ngày để giữ độ nhạy kiến thức.',
      ];
    } else {
      const topWeak = weakTopics.slice(0, 3);
      const statsContext = topWeak
        .map(
          (w, idx) =>
            `${idx + 1}. Chuyên đề/Bài: "${w.topicTitle}" (${w.courseTitle}${w.chapterTitle ? ` - ${w.chapterTitle}` : ''}) — Sai ${w.wrongCount}/${w.totalQuestions} câu (${w.wrongRatePercent}%), ĐTB ${w.averageScore ?? 'N/A'}/10. Ví dụ câu hay sai: ${w.sampleMistakes.join(' | ')}`,
        )
        .join('\n');

      const systemPrompt = `Bạn là Cố vấn Học tập AI (AI Coach) của nền tảng học tập TKU Academy.
Hãy xưng "bạn" (trò chuyện trực tiếp với học sinh, không gọi ngôi thứ 3 là "học sinh"), bám sát đúng môn học/chuyên đề trong số liệu THẬT dưới đây và trả về DUY NHẤT JSON hợp lệ:
{"summaryText": "1-2 câu nhận xét ngắn gọn, chỉ rõ bạn đang hay sai ở chuyên đề/dạng câu nào", "actionSteps": ["Gợi ý 1 ngắn gọn cụ thể theo đúng chuyên đề trên", "Gợi ý 2 ngắn gọn cụ thể", "Gợi ý 3 ngắn gọn cụ thể"]}
Không bọc markdown \`\`\`json.`;

      const userPrompt = `Thống kê chung: ${visibleSubmissions.length} bài nộp, ĐTB ${averageScore ?? 'N/A'}/10, tổng lượt sai ${totalWrongAnswers}/${totalQuestionsAnswered}.\nTop phần yếu:\n${statsContext}`;

      const llmText = await this.generateWithLlm(systemPrompt, userPrompt, {
        timeoutMs: 3800,
        maxModelsPerProvider: 1,
        maxTokens: 550,
      });
      if (llmText) {
        try {
          const jsonMatch = llmText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]) as {
              summaryText?: string;
              actionSteps?: string[];
            };
            if (parsed.summaryText?.trim()) {
              summaryText = parsed.summaryText.trim();
              actionSteps = Array.isArray(parsed.actionSteps)
                ? parsed.actionSteps.map((s) => String(s).trim()).filter(Boolean).slice(0, 4)
                : [];
              generatedWithAi = true;
            }
          }
        } catch {
          // fallback cleanly below
        }
      }

      if (!summaryText) {
        const primary = weakTopics[0];
        summaryText = `Bạn đang sai nhiều nhất ở "${primary.topicTitle}" (${primary.courseTitle}) với ${primary.wrongCount}/${primary.totalQuestions} lượt chưa đạt (${primary.wrongRatePercent}%)${averageScore !== null ? `. Điểm trung bình hiện tại của bạn là ${averageScore}/10.` : '.'}`;
        actionSteps = [
          primary.lessonId
            ? `Mở lại video bài giảng "${primary.lessonTitle || primary.topicTitle}" để rà soát lại phần lý thuyết và ví dụ mẫu.`
            : `Xem lại lời giải chi tiết của các câu đã làm sai trong bài "${primary.assessmentTitle}".`,
          'Bấm "Luyện tất cả" hoặc "Đề nhanh 10 câu" ngay bên dưới để làm lại các câu từng sai kèm xáo trộn đáp án.',
          'Kết hợp ôn nhanh bộ Flashcard trong bài học cho đến khi nắm chắc kiến thức trọng tâm.',
        ];
      }
    }

    const payload = {
      hasData: true,
      generatedWithAi,
      summaryText,
      actionSteps,
      overallStats: {
        totalSubmissions: visibleSubmissions.length,
        averageScore,
        totalQuestionsAnswered,
        totalWrongAnswers,
      },
      weakTopics,
    };

    if (this.weaknessCache.size >= 300) {
      const oldestKey = this.weaknessCache.keys().next().value;
      if (oldestKey) {
        this.weaknessCache.delete(oldestKey);
      }
    }
    this.weaknessCache.set(cacheKey, {
      signature,
      cachedAt: Date.now(),
      payload,
    });

    return payload;
  }
}

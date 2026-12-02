import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class UpdateLessonProgressDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  lastPosition?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  progressPercent?: number;
}

export class GeneratePracticeExamDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  topic?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  matrix?: Partial<
    Record<
      'RECOGNITION' | 'UNDERSTANDING' | 'APPLICATION' | 'HIGH_APPLICATION',
      number
    >
  >;
}

export class UpdateWeeklyGoalDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  weeklyGoalLessons?: number;
}

export class AntiCheatViolationLogDto {
  @ApiProperty()
  @IsEnum(['TAB_SWITCH', 'FULLSCREEN_EXIT'])
  type!: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  timestamp!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  detail?: string;
}

export class AntiCheatPayloadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  tabSwitchCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  fullscreenExitCount?: number;

  @ApiPropertyOptional({ type: [AntiCheatViolationLogDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(300)
  @ValidateNested({ each: true })
  @Type(() => AntiCheatViolationLogDto)
  violationLogs?: AntiCheatViolationLogDto[];
}

export class DraftAnswerItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  selectedOptionId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedOptionIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  answerText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  answerImageUrl?: string;
}

export class EnrollWithKeyDto {
  @ApiProperty({
    description: 'Mã Key tham gia khóa học (dùng 1 lần, định dạng: TKU-CHEM-XXXX-YYYY)',
    example: 'TKU-CHEM-8X92-KL41',
  })
  @IsNotEmpty({ message: 'Vui lòng nhập mã Key kích hoạt.' })
  @IsString({ message: 'Mã Key phải là chuỗi ký tự.' })
  @MinLength(6, { message: 'Mã Key kích hoạt phải có độ dài tối thiểu 6 ký tự.' })
  key!: string;
}

export class CreateCommentDto {
  @ApiProperty({
    description: 'Nội dung câu hỏi hoặc phản hồi thảo luận',
    example: 'Thầy cho em hỏi ở mốc 05:24 tại sao chất X lại phản ứng tạo kết tủa?',
  })
  @IsNotEmpty({ message: 'Nội dung thảo luận không được để trống.' })
  @IsString({ message: 'Nội dung thảo luận phải là chuỗi ký tự.' })
  content!: string;

  @ApiProperty({
    description: 'Mã UUID của câu hỏi gốc nếu là câu trả lời phân cấp (Nested Reply)',
    required: false,
    example: 'd290f1ee-6c54-4b01-90e6-d701748f0851',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Mã câu hỏi gốc không đúng định dạng UUID.' })
  parentId?: string;

  @ApiProperty({
    description: 'Mốc thời gian video bài giảng (tính bằng giây, ví dụ 324 cho 05:24)',
    required: false,
    example: 324,
  })
  @IsOptional()
  @IsInt({ message: 'Mốc thời gian video phải là số nguyên (giây).' })
  @Min(0, { message: 'Mốc thời gian video không được là số âm.' })
  videoTimestamp?: number;
}

export class CreateLessonNoteDto {
  @ApiProperty({
    description: 'Nội dung ghi chú của học sinh',
    example: 'Este no, đơn chức mạch hở: CnH2nO2 (n >= 2).',
  })
  @IsNotEmpty({ message: 'Nội dung ghi chú không được để trống.' })
  @IsString({ message: 'Nội dung ghi chú phải là chuỗi ký tự.' })
  content!: string;

  @ApiProperty({
    description: 'Mốc thời gian video bài giảng tính theo giây (ví dụ: 225 = 03:45)',
    example: 225,
    required: false,
  })
  @IsOptional()
  @IsInt({ message: 'Mốc thời gian video phải là số nguyên giây.' })
  @Min(0, { message: 'Mốc thời gian không được âm.' })
  videoTimestamp?: number;
}

export class UpdateLessonNoteDto {
  @ApiProperty({
    description: 'Nội dung ghi chú cập nhật',
    example: 'Este no, đơn chức mạch hở: CnH2nO2 (n >= 2). Phản ứng thủy phân kiềm là phản ứng một chiều.',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Nội dung ghi chú phải là chuỗi ký tự.' })
  content?: string;

  @ApiProperty({
    description: 'Mốc thời gian video bài giảng tính theo giây',
    example: 240,
    required: false,
  })
  @IsOptional()
  @IsInt({ message: 'Mốc thời gian video phải là số nguyên giây.' })
  @Min(0, { message: 'Mốc thời gian không được âm.' })
  videoTimestamp?: number;
}

export class SaveAssessmentDraftDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  answers?: Record<string, DraftAnswerItemDto>;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  flaggedQuestionIds?: string[];

  @ApiPropertyOptional({ type: AntiCheatPayloadDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AntiCheatPayloadDto)
  antiCheat?: AntiCheatPayloadDto;
}

export class SubmitAnswerItemDto extends DraftAnswerItemDto {
  @ApiProperty()
  @IsUUID()
  questionId!: string;
}

export class SubmitAssessmentDto {
  @ApiProperty({ type: [SubmitAnswerItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubmitAnswerItemDto)
  answers!: SubmitAnswerItemDto[];

  @ApiPropertyOptional({ type: AntiCheatPayloadDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AntiCheatPayloadDto)
  antiCheat?: AntiCheatPayloadDto;
}

export class UpsertLessonFeedbackDto {
  @ApiProperty()
  @IsEnum(['EASY', 'NEED_EXPLANATION'], {
    message: 'Mức độ hiểu bài không hợp lệ.',
  })
  understanding!: 'EASY' | 'NEED_EXPLANATION';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;
}

export class UpsertCourseReviewDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}

export class UpdateFlashcardProgressDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isMastered?: boolean;
}

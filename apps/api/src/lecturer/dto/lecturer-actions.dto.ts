import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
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
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type {
  CreateAssessmentDto,
  LessonAttachmentInput,
  LessonFlashcardInput,
  QuestionDifficultyLevel,
  UpdateAssessmentDto,
  UpsertQuestionBankPayload,
} from '../lecturer.service.js';

export class SaveStudentProgressNoteDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Mã khóa học không hợp lệ.' })
  courseId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  note!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  noteId?: string;
}

export class LecturerChapterTitleDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Tiêu đề chương không được để trống.' })
  @MaxLength(255)
  title!: string;
}

export class LecturerAttachmentDto implements LessonAttachmentInput {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  fileUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  fileType?: LessonAttachmentInput['fileType'];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  type?: LessonAttachmentInput['type'];

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  fileSize?: number | null;
}

export class LecturerCreateLessonDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Tên bài học không được để trống.' })
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  videoUrl?: string;

  @ApiPropertyOptional({ type: [LecturerAttachmentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LecturerAttachmentDto)
  attachments?: LecturerAttachmentDto[];
}

export class LecturerUpdateLessonDto extends PartialType(LecturerCreateLessonDto) {}

export class SaveSubmissionFeedbackDto {
  @ApiProperty()
  @IsString()
  @MaxLength(5000)
  feedback!: string;
}

export class GradeSubmissionItemDto {
  @ApiProperty()
  @IsUUID()
  questionId!: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  score!: number;
}

export class GradeSubmissionDto {
  @ApiPropertyOptional({ type: [GradeSubmissionItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeSubmissionItemDto)
  grades?: GradeSubmissionItemDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  feedback?: string;
}

export class NotifyAssessmentDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetStudentIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  force?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customMessage?: string;
}

export class ImportAssessmentToBankDto {
  @ApiProperty()
  @IsUUID()
  assessmentId!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  topic!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(['RECOGNITION', 'UNDERSTANDING', 'APPLICATION', 'HIGH_APPLICATION'])
  difficulty?: QuestionDifficultyLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isShared?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  questionIds?: string[];
}

export class PickFromQuestionBankDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  questionBankIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  topic?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  difficulty?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  count?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  matrix?: Partial<Record<QuestionDifficultyLevel, number>>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(['append', 'replace'])
  mode?: 'append' | 'replace';
}

export class LessonFlashcardInputDto implements LessonFlashcardInput {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  frontText!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  backText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  hint?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class SaveLessonFlashcardsDto {
  @ApiPropertyOptional({ type: [LessonFlashcardInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonFlashcardInputDto)
  flashcards?: LessonFlashcardInputDto[];
}

export class CreateAssessmentBodyDto implements CreateAssessmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  type?: CreateAssessmentDto['type'];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lessonId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  durationMinutes?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  assignSettings?: CreateAssessmentDto['assignSettings'];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notifyStudents?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetStudentIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  questions?: CreateAssessmentDto['questions'];
}

export class UpdateAssessmentBodyDto
  extends PartialType(CreateAssessmentBodyDto)
  implements UpdateAssessmentDto {}

export class UpsertQuestionBankBodyDto implements UpsertQuestionBankPayload {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  courseId?: string | null;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  topic!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(['RECOGNITION', 'UNDERSTANDING', 'APPLICATION', 'HIGH_APPLICATION'])
  difficulty?: QuestionDifficultyLevel;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  content!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  type!: UpsertQuestionBankPayload['type'];

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  explanation?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  solutionText?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  solutionFileUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isShared?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  options?: UpsertQuestionBankPayload['options'];
}

export class UpdateQuestionBankBodyDto
  extends PartialType(UpsertQuestionBankBodyDto)
  implements Partial<UpsertQuestionBankPayload> {}

import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description:
      'Refresh token để cấp mới access token (tùy chọn khi gửi kèm qua HttpOnly Cookie)',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Refresh token phải là chuỗi ký tự.' })
  refreshToken?: string;
}

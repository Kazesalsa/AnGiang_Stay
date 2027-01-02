package com.angiangstay.module.homestay.controller;

import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.response.ApiResponse;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class MediaController {

    private static final long MAX_BYTES = 5L * 1024L * 1024L;
    private static final Map<String, String> ALLOWED_TYPES = Map.of(
        "image/jpeg",
        ".jpg",
        "image/png",
        ".png",
        "image/webp",
        ".webp"
    );

    @Value("${app.media.upload-dir:./uploads}")
    private String uploadDir;

    @PostMapping(
        value = "/api/v1/host/media/upload",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Map<String, String>> uploadHomestayImage(@RequestPart("file") MultipartFile file) {
        return storeImage(file, "homestays");
    }

    @PostMapping(
        value = "/api/v1/admin/media/upload",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Map<String, String>> uploadAdminBlogImage(@RequestPart("file") MultipartFile file) {
        return storeImage(file, "blogs");
    }

    private ApiResponse<Map<String, String>> storeImage(MultipartFile file, String folder) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("EMPTY_FILE", "Vui lòng chọn tệp ảnh để tải lên");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BusinessException(
                HttpStatus.PAYLOAD_TOO_LARGE,
                "FILE_TOO_LARGE",
                "Dung lượng ảnh vượt quá giới hạn 5MB"
            );
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        String ext = ALLOWED_TYPES.get(contentType);
        if (ext == null) {
            throw new BusinessException(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "INVALID_FILE_TYPE",
                "Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WebP"
            );
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BusinessException("FILE_READ_ERROR", "Không thể đọc tệp ảnh tải lên");
        }
        if (!matchesMagicBytes(bytes, ext)) {
            throw new BusinessException(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "INVALID_FILE_SIGNATURE",
                "Nội dung tệp không phải ảnh JPG, PNG hoặc WebP hợp lệ"
            );
        }
        String filename = UUID.randomUUID() + ext;
        Path dir = Paths.get(uploadDir, folder).toAbsolutePath().normalize();
        Path target = dir.resolve(filename).normalize();
        if (!target.startsWith(dir)) {
            throw new BusinessException("INVALID_PATH", "Đường dẫn lưu tệp không hợp lệ");
        }
        try {
            Files.createDirectories(dir);
            Files.write(target, bytes);
        } catch (IOException ex) {
            throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "FILE_STORE_ERROR",
                "Không thể lưu ảnh trên máy chủ"
            );
        }
        return ApiResponse.ok("Tải ảnh lên thành công", Map.of("url", "/uploads/" + folder + "/" + filename));
    }

    private static boolean matchesMagicBytes(byte[] b, String ext) {
        if (b.length < 12) return false;
        return switch (ext) {
            case ".jpg" -> (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
            case ".png" -> (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
            case ".webp" -> b[0] == 'R' &&
            b[1] == 'I' &&
            b[2] == 'F' &&
            b[3] == 'F' &&
            b[8] == 'W' &&
            b[9] == 'E' &&
            b[10] == 'B' &&
            b[11] == 'P';
            default -> false;
        };
    }
}

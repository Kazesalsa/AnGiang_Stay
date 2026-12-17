package com.angiangstay.module.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LoginRequest {

    @NotBlank(message = "Vui lòng nhập địa chỉ Email")
    @Email(message = "Email không đúng định dạng (ví dụ: ten@gmail.com)")
    private String email;

    @NotBlank(message = "Vui lòng nhập mật khẩu")
    private String password;
}

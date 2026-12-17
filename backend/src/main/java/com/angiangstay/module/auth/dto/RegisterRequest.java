package com.angiangstay.module.auth.dto;

import com.angiangstay.common.enums.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {

    @NotBlank(message = "Vui lòng nhập địa chỉ Email")
    @Email(message = "Email không đúng định dạng (ví dụ: ten@gmail.com)")
    @Size(max = 150, message = "Email không được vượt quá 150 ký tự")
    private String email;

    @NotBlank(message = "Vui lòng nhập mật khẩu")
    @Size(min = 8, max = 100, message = "Mật khẩu phải có ít nhất 8 ký tự")
    private String password;

    @NotBlank(message = "Vui lòng nhập họ và tên")
    @Size(min = 2, max = 150, message = "Họ và tên phải từ 2 đến 150 ký tự")
    private String fullName;

    @NotBlank(message = "Vui lòng nhập số điện thoại")
    @Pattern(regexp = "^[0-9+\\-.\\s]{9,20}$", message = "Số điện thoại phải từ 9–15 chữ số (ví dụ: 0901234567)")
    private String phone;

    /**
     * Chỉ cho phép đăng ký CUSTOMER hoặc HOST (mặc định CUSTOMER; chặn tuyệt đối tự đăng ký ADMIN).
     */
    private Role role;
}

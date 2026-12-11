package com.angiangstay.module.homestay.dto;

import com.angiangstay.common.enums.ApprovalStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class ApprovalRequest {

    @NotNull(message = "Trạng thái duyệt không được để trống")
    private ApprovalStatus approvalStatus;
}

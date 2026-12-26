package com.angiangstay.module.contract.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.contract.service.ContractService;
import com.angiangstay.module.contract.service.ContractService.ContractResponse;
import com.angiangstay.module.contract.service.ContractService.ContractVerifyResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ContractController {

    private final ContractService contractService;

    @GetMapping("/api/v1/bookings/{id}/contract")
    public ApiResponse<ContractResponse> getContract(
        @AuthenticationPrincipal CustomUserDetails user,
        @PathVariable Long id
    ) {
        return ApiResponse.ok(contractService.getBookingContract(user, id));
    }

    @GetMapping("/api/v1/public/contracts/verify/{token}")
    public ApiResponse<ContractVerifyResponse> verifyContract(@PathVariable String token) {
        return ApiResponse.ok(contractService.verifyByToken(token));
    }
}

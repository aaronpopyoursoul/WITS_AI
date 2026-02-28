package com.mycompany.appliance.sales.controller;

import com.mycompany.appliance.sales.dto.UserProfileDto;
import com.mycompany.appliance.sales.service.UserProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "User profile API")
public class UserController {

    private final UserProfileService userProfileService;

    @GetMapping("/me")
    @Operation(summary = "Current user", description = "Return profile of the authenticated user")
    @org.springframework.security.access.prepost.PreAuthorize("isAuthenticated()")
    public ResponseEntity<UserProfileDto> me(@AuthenticationPrincipal UserDetails userDetails) {
        UserProfileDto profile = userProfileService.getProfile(userDetails);
        return ResponseEntity.ok(profile);
    }
}

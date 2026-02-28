package com.mycompany.appliance.sales.service;

import com.mycompany.appliance.sales.dto.UserProfileDto;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class UserProfileService {

    public UserProfileDto getProfile(UserDetails userDetails) {
        List<String> roles = userDetails.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toList());
        return new UserProfileDto(userDetails.getUsername(), roles);
    }
}

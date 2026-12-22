package com.angiangstay.common.security;

import com.angiangstay.common.enums.Role;
import com.angiangstay.module.auth.entity.User;
import java.time.LocalDateTime;
import java.util.*;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

@Getter
public class CustomUserDetails implements UserDetails {

    private final Long id;
    private final String email, fullName, password;
    private final Role role;
    private final boolean locked;
    private final LocalDateTime lockedUntil;

    public CustomUserDetails(User u) {
        id = u.getId();
        email = u.getEmail();
        fullName = u.getFullName();
        password = u.getPasswordHash();
        role = u.getRole();
        locked = Boolean.TRUE.equals(u.getIsLocked());
        lockedUntil = u.getLockedUntil();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonLocked() {
        return !locked && (lockedUntil == null || !lockedUntil.isAfter(LocalDateTime.now()));
    }

    @Override
    public boolean isEnabled() {
        return !locked;
    }
}

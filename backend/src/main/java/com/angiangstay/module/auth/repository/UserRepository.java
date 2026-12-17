package com.angiangstay.module.auth.repository;

import com.angiangstay.common.enums.Role;
import com.angiangstay.module.auth.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    @Query("""
            SELECT u FROM User u
            WHERE u.role IN :roles
              AND u.isLocked IN :lockStates
              AND LOWER(CONCAT(u.fullName, ' ', u.email, ' ', COALESCE(u.phone, ''))) LIKE :kw
            """)
    Page<User> searchAdminUsers(
            @Param("roles") List<Role> roles,
            @Param("lockStates") List<Boolean> lockStates,
            @Param("kw") String kwPattern,
            Pageable pageable
    );
}

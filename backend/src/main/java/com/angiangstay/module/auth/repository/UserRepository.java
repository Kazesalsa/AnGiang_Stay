package com.angiangstay.module.auth.repository;

import com.angiangstay.common.enums.Role;
import com.angiangstay.module.auth.entity.User;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByPhone(String phone);
    boolean existsByPhoneAndIdNot(String phone, Long id);

    @Query(
        "SELECT u FROM User u WHERE u.role IN :roles AND u.isLocked IN :lockStates AND LOWER(CONCAT(u.fullName,' ',u.email,' ',COALESCE(u.phone,''))) LIKE :kw"
    )
    Page<User> searchAdminUsers(
        @Param("roles") List<Role> roles,
        @Param("lockStates") List<Boolean> lockStates,
        @Param("kw") String kw,
        Pageable p
    );
}

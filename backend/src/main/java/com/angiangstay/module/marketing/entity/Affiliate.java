package com.angiangstay.module.marketing.entity;

import com.angiangstay.module.auth.entity.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "affiliates")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Affiliate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 50)
    private String channel;

    @Builder.Default
    @Column(name = "click_count", nullable = false)
    private Integer clickCount = 0;
}

package com.angiangstay.module.marketing.repository;

import com.angiangstay.module.marketing.entity.BlogPost;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface BlogPostRepository extends JpaRepository<BlogPost, Long> {

    boolean existsBySlug(String slug);

    @Query("""
            SELECT b FROM BlogPost b
            WHERE LOWER(b.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(b.metaDesc) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(b.slug) LIKE LOWER(CONCAT('%', :keyword, '%'))
            """)
    Page<BlogPost> searchPublicPosts(@Param("keyword") String keyword, Pageable pageable);

    @Query("""
            SELECT DISTINCT b FROM BlogPost b
            JOIN FETCH b.author
            LEFT JOIN FETCH b.recommendedHomestays h
            LEFT JOIN FETCH h.zone
            WHERE b.slug = :slug
            """)
    Optional<BlogPost> findWithDetailsBySlug(@Param("slug") String slug);
}

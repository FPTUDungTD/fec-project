package com.fec.backend.repository;

import com.fec.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    interface AvatarBlobProjection {
        String getAvatarData();
        String getAvatarContentType();
    }

    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByUsernameIgnoreCase(String username);
    Optional<User> findByActivationToken(String activationToken);
    Optional<User> findByAvatarUrl(String avatarUrl);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByUsernameIgnoreCase(String username);
    List<User> findAllByOrderByCreatedAtDesc();

    @Query("""
            SELECT new com.fec.backend.model.User(
                u.userId, u.fullName, u.username, u.email, u.password,
                u.studentId, u.phone, u.department, u.avatarUrl,
                u.role, u.state, u.activationToken, u.createdAt
            )
            FROM User u
            WHERE LOWER(u.email) = LOWER(:email)
            """)
    Optional<User> findLightByEmailIgnoreCase(@Param("email") String email);

    @Query("""
            SELECT new com.fec.backend.model.User(
                u.userId, u.fullName, u.username, u.email, u.password,
                u.studentId, u.phone, u.department, u.avatarUrl,
                u.role, u.state, u.activationToken, u.createdAt
            )
            FROM User u
            WHERE LOWER(u.username) = LOWER(:username)
            """)
    Optional<User> findLightByUsernameIgnoreCase(@Param("username") String username);

    @Query("""
            SELECT new com.fec.backend.model.User(
                u.userId, u.fullName, u.username, u.email, u.password,
                u.studentId, u.phone, u.department, u.avatarUrl,
                u.role, u.state, u.activationToken, u.createdAt
            )
            FROM User u
            ORDER BY u.createdAt DESC
            """)
    List<User> findAllLightOrderByCreatedAtDesc();

    @Query("SELECT u.avatarData AS avatarData, u.avatarContentType AS avatarContentType FROM User u WHERE u.avatarUrl = :avatarUrl")
    Optional<AvatarBlobProjection> findAvatarBlobByAvatarUrl(@Param("avatarUrl") String avatarUrl);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.state = true WHERE UPPER(u.role) = 'ADMIN' AND u.state = false")
    int unlockAllAdmins();

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.role = 'ADMIN', u.state = true WHERE LOWER(u.email) = LOWER(:email) AND (UPPER(u.role) <> 'ADMIN' OR u.state = false)")
    int ensureCoreAdminActive(@Param("email") String email);
}

package com.smartpark.repository;

import com.smartpark.model.User;
import com.smartpark.model.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findByRole(UserRole role);

    boolean existsByRole(UserRole role);

    Optional<User> findByVerificationOtpHash(String verificationOtpHash);
}

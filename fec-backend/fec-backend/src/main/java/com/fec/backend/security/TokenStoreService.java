package com.fec.backend.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Stores refresh tokens in Redis (primary) with a resilient in-memory fallback
 * if Redis is not started in a local environment.
 */
@Service
@Slf4j
public class TokenStoreService {

    private final StringRedisTemplate redisTemplate;
    private final Map<String, LocalEntry> fallbackStore = new ConcurrentHashMap<>();

    public TokenStoreService(@Autowired(required = false) StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void saveRefreshToken(String email, String refreshToken, long ttlMillis) {
        String key = "fec:refresh:" + email.toLowerCase();
        if (redisTemplate != null) {
            try {
                redisTemplate.opsForValue().set(key, refreshToken, Duration.ofMillis(ttlMillis));
                return;
            } catch (Exception ex) {
                log.debug("Redis unavailable, falling back to in-memory token store: {}", ex.getMessage());
            }
        }
        fallbackStore.put(key, new LocalEntry(refreshToken, System.currentTimeMillis() + ttlMillis));
    }

    public boolean validateRefreshToken(String email, String refreshToken) {
        String key = "fec:refresh:" + email.toLowerCase();
        if (redisTemplate != null) {
            try {
                String stored = redisTemplate.opsForValue().get(key);
                if (stored != null) {
                    return stored.equals(refreshToken);
                }
            } catch (Exception ex) {
                log.debug("Redis unavailable on validate, checking in-memory store: {}", ex.getMessage());
            }
        }
        LocalEntry entry = fallbackStore.get(key);
        if (entry == null) return false;
        if (System.currentTimeMillis() > entry.expiresAt) {
            fallbackStore.remove(key);
            return false;
        }
        return entry.token.equals(refreshToken);
    }

    public void revokeRefreshToken(String email) {
        String key = "fec:refresh:" + email.toLowerCase();
        fallbackStore.remove(key);
        if (redisTemplate != null) {
            try {
                redisTemplate.delete(key);
            } catch (Exception ex) {
                log.debug("Redis unavailable on revoke: {}", ex.getMessage());
            }
        }
    }

    public void savePasswordResetCode(String email, String code, long ttlMillis) {
        String key = "fec:pwdreset:" + email.toLowerCase();
        if (redisTemplate != null) {
            try {
                redisTemplate.opsForValue().set(key, code, Duration.ofMillis(ttlMillis));
                return;
            } catch (Exception ex) {
                log.debug("Redis unavailable, falling back to in-memory reset store: {}", ex.getMessage());
            }
        }
        fallbackStore.put(key, new LocalEntry(code, System.currentTimeMillis() + ttlMillis));
    }

    public boolean validatePasswordResetCode(String email, String code) {
        if (email == null || code == null || code.isBlank()) return false;
        String key = "fec:pwdreset:" + email.toLowerCase();
        if (redisTemplate != null) {
            try {
                String stored = redisTemplate.opsForValue().get(key);
                if (stored != null) {
                    return stored.equals(code.trim());
                }
            } catch (Exception ex) {
                log.debug("Redis unavailable on reset validate, checking in-memory store: {}", ex.getMessage());
            }
        }
        LocalEntry entry = fallbackStore.get(key);
        if (entry == null) return false;
        if (System.currentTimeMillis() > entry.expiresAt) {
            fallbackStore.remove(key);
            return false;
        }
        return entry.token.equals(code.trim());
    }

    public void revokePasswordResetCode(String email) {
        String key = "fec:pwdreset:" + email.toLowerCase();
        fallbackStore.remove(key);
        if (redisTemplate != null) {
            try {
                redisTemplate.delete(key);
            } catch (Exception ex) {
                log.debug("Redis unavailable on reset revoke: {}", ex.getMessage());
            }
        }
    }

    private record LocalEntry(String token, long expiresAt) {}
}

package com.fec.backend.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Stores refresh & password-reset tokens in Redis (when configured) with an instant
 * in-memory fallback and circuit-breaker cooldown so auth requests never stall on
 * an unreachable Redis instance.
 */
@Service
@Slf4j
public class TokenStoreService {

    private static final long REDIS_COOLDOWN_MS = 60_000L;

    private final StringRedisTemplate redisTemplate;
    private final boolean redisConfigured;
    private final AtomicLong redisRetryAfterMs = new AtomicLong(0);
    private final Map<String, LocalEntry> fallbackStore = new ConcurrentHashMap<>();

    public TokenStoreService(
            @Autowired(required = false) StringRedisTemplate redisTemplate,
            @Value("${spring.data.redis.host:}") String redisHost
    ) {
        this.redisTemplate = redisTemplate;
        this.redisConfigured = redisTemplate != null && redisHost != null && !redisHost.isBlank();
        if (!this.redisConfigured) {
            log.info("Redis host not configured; using fast in-memory token store.");
        }
    }

    private boolean canUseRedis() {
        return redisConfigured && System.currentTimeMillis() >= redisRetryAfterMs.get();
    }

    private void tripRedisBreaker(Exception ex) {
        redisRetryAfterMs.set(System.currentTimeMillis() + REDIS_COOLDOWN_MS);
        log.debug("Redis unavailable, falling back to in-memory token store for 60s: {}", ex.getMessage());
    }

    public void saveRefreshToken(String email, String refreshToken, long ttlMillis) {
        String key = "fec:refresh:" + email.toLowerCase();
        fallbackStore.put(key, new LocalEntry(refreshToken, System.currentTimeMillis() + ttlMillis));
        if (canUseRedis()) {
            try {
                redisTemplate.opsForValue().set(key, refreshToken, Duration.ofMillis(ttlMillis));
            } catch (Exception ex) {
                tripRedisBreaker(ex);
            }
        }
    }

    public boolean validateRefreshToken(String email, String refreshToken) {
        String key = "fec:refresh:" + email.toLowerCase();
        if (canUseRedis()) {
            try {
                String stored = redisTemplate.opsForValue().get(key);
                if (stored != null) {
                    return stored.equals(refreshToken);
                }
            } catch (Exception ex) {
                tripRedisBreaker(ex);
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
        if (canUseRedis()) {
            try {
                redisTemplate.delete(key);
            } catch (Exception ex) {
                tripRedisBreaker(ex);
            }
        }
    }

    public void savePasswordResetCode(String email, String code, long ttlMillis) {
        String key = "fec:pwdreset:" + email.toLowerCase();
        fallbackStore.put(key, new LocalEntry(code, System.currentTimeMillis() + ttlMillis));
        if (canUseRedis()) {
            try {
                redisTemplate.opsForValue().set(key, code, Duration.ofMillis(ttlMillis));
            } catch (Exception ex) {
                tripRedisBreaker(ex);
            }
        }
    }

    public boolean validatePasswordResetCode(String email, String code) {
        if (email == null || code == null || code.isBlank()) return false;
        String key = "fec:pwdreset:" + email.toLowerCase();
        if (canUseRedis()) {
            try {
                String stored = redisTemplate.opsForValue().get(key);
                if (stored != null) {
                    return stored.equals(code.trim());
                }
            } catch (Exception ex) {
                tripRedisBreaker(ex);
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
        if (canUseRedis()) {
            try {
                redisTemplate.delete(key);
            } catch (Exception ex) {
                tripRedisBreaker(ex);
            }
        }
    }

    private record LocalEntry(String token, long expiresAt) {}
}

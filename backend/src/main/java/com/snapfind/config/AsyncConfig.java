package com.snapfind.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

/**
 * Dedicated thread pool for AI face-processing calls, kept separate from
 * Tomcat's request-handling threads so a folder of a few thousand photos
 * doesn't starve the rest of the API. See PhotoProcessingService.
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    @Bean(name = "aiProcessingExecutor")
    public Executor aiProcessingExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(2000); // thousands of photos per plan Phase 3
        executor.setThreadNamePrefix("ai-process-");
        executor.initialize();
        return executor;
    }
}

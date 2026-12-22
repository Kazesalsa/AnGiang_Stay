package com.angiangstay;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.*;

@SpringBootApplication
@EnableScheduling
@EnableAsync
public class AnGiangStayApplication {

    public static void main(String[] args) {
        SpringApplication.run(AnGiangStayApplication.class, args);
    }
}

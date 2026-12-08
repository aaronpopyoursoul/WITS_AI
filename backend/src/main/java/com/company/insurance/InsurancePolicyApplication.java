package com.company.insurance;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.company.insurance.policy.mapper")
public class InsurancePolicyApplication {

    public static void main(String[] args) {
        SpringApplication.run(InsurancePolicyApplication.class, args);
    }
}

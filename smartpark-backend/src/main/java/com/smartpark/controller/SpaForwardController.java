package com.smartpark.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class SpaForwardController {

    @GetMapping(value = {
            "/login",
            "/register",
            "/about",
            "/customer",
            "/customer/**",
            "/admin",
            "/admin/**"
    })
    public String forwardFrontendRoutes() {
        return "forward:/index.html";
    }
}

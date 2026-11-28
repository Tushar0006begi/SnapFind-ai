package com.snapfind.guest.dto;

public record NotifyOptInRequest(String sessionToken, String email, String phone) {
}

-- SmartPark database schema (MySQL 8+)
--
-- You do NOT need to run this by hand: with the default
-- spring.jpa.hibernate.ddl-auto=update setting, Spring Boot creates and
-- updates these tables automatically from the entity classes on startup.
--
-- This file is provided for reference, for manual setup on a shared
-- database where auto-DDL is disabled, or for your project documentation.

CREATE DATABASE IF NOT EXISTS smartpark
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE smartpark;

CREATE TABLE IF NOT EXISTS users (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100)   NOT NULL,
  email          VARCHAR(100)   NOT NULL UNIQUE,
  password_hash  VARCHAR(128)   NOT NULL,
  password_salt  VARCHAR(64)    NOT NULL,
  role           VARCHAR(20)    NOT NULL DEFAULT 'CUSTOMER',     -- CUSTOMER | ADMIN
  created_at     DATETIME       NOT NULL,
  INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS parking_slots (
  id             VARCHAR(8)     NOT NULL PRIMARY KEY,           -- P1..P8
  status         VARCHAR(20)    NOT NULL DEFAULT 'AVAILABLE',   -- AVAILABLE | BOOKED | MAINTENANCE
  user_id        BIGINT         NULL,
  customer_name  VARCHAR(255)   NULL,
  vehicle_number VARCHAR(50)    NULL,
  duration_hours INT            NULL,
  fee            DOUBLE         NULL,
  booked_at      DATETIME       NULL,
  INDEX idx_parking_slots_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booking_history (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT         NULL,
  slot_id        VARCHAR(8)     NOT NULL,
  action         VARCHAR(20)    NOT NULL,                       -- BOOKED | CANCELLED | BLOCKED | UNBLOCKED
  customer_name  VARCHAR(255)   NULL,
  vehicle_number VARCHAR(50)    NULL,
  duration_hours INT            NULL,
  fee            DOUBLE         NULL,
  timestamp      DATETIME       NOT NULL,
  INDEX idx_booking_history_user_id (user_id),
  INDEX idx_booking_history_slot_id (slot_id),
  INDEX idx_booking_history_action (action),
  INDEX idx_booking_history_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed the 8 slots (the app also does this automatically on first boot
-- via DataInitializer if the table is empty).
INSERT IGNORE INTO parking_slots (id, status) VALUES
  ('P1','AVAILABLE'), ('P2','AVAILABLE'), ('P3','AVAILABLE'), ('P4','AVAILABLE'),
  ('P5','AVAILABLE'), ('P6','AVAILABLE'), ('P7','AVAILABLE'), ('P8','AVAILABLE');

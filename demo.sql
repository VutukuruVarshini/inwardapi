CREATE DATABASE IF NOT EXISTS inward_app;
USE inward_app;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(100) UNIQUE,
  mobile VARCHAR(20),
  password VARCHAR(255)
);

CREATE TABLE inwards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  gatein_number INT,
  entry_date DATE,
  vehicle_number VARCHAR(50),
  vehicle_in_time VARCHAR(20),
  supplier_name VARCHAR(100),

);

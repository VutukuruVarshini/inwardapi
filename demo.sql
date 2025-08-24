-- Create database if not exists
CREATE DATABASE IF NOT EXISTS inward_app;
USE inward_app;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL
);

-- Inwards table with all latest fields
CREATE TABLE IF NOT EXISTS inwards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  gatein_number INT NOT NULL,
  entry_date DATE NOT NULL,
  vehicle_number VARCHAR(50) NOT NULL,
  vehicle_in_time VARCHAR(20) NOT NULL,
  supplier_name VARCHAR(100) NOT NULL,
  supplier_code VARCHAR(100),
  purchase_order VARCHAR(100),
  po_type VARCHAR(50),
  invoice_number VARCHAR(100),
  invoice_date DATE,
  entered_by VARCHAR(100),
  remarks TEXT
);




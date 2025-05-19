CREATE DATABASE IF NOT EXISTS whatsapp_gateway;
USE whatsapp_gateway;

CREATE TABLE IF NOT EXISTS messages (
  id INT PRIMARY KEY AUTO_INCREMENT,
  receiver VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('sent', 'delivered', 'read', 'failed') DEFAULT 'sent',
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  session_id INT,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL,
  attachment_type ENUM('image', 'video', 'document', 'vcard') NULL,
  attachment_name VARCHAR(255) NULL
);

CREATE TABLE IF NOT EXISTS auto_replies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  keyword VARCHAR(255) NOT NULL,
  response TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  session_id INT,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL
); 

CREATE TABLE sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    status ENUM('active', 'inactive') DEFAULT 'inactive',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_active TIMESTAMP NULL
);
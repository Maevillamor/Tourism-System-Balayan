-- Reference schema. The recommended way to create or upgrade the database is
-- `npm run setup` (setupDatabase.js), which also migrates older databases safely.
CREATE DATABASE IF NOT EXISTS visit_balayan CHARACTER SET utf8mb4;
USE visit_balayan;

CREATE TABLE IF NOT EXISTS services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  operating_days VARCHAR(20) NOT NULL,      -- 0=Sun ... 6=Sat
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  slot_minutes INT NOT NULL DEFAULT 60,
  capacity INT NOT NULL DEFAULT 1,
  break_start TIME NOT NULL DEFAULT '12:00:00',
  break_end TIME NOT NULL DEFAULT '13:00:00',
  active TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS blocked_dates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  service_id INT NOT NULL,
  date DATE NOT NULL,
  label VARCHAR(60) NULL,
  UNIQUE KEY uq_blocked_service_date (service_id, date),
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(20) UNIQUE NULL,
  visitor_type ENUM('Citizen','Student','Government','Business') NOT NULL,
  service_id INT NOT NULL,
  date DATE NOT NULL,
  time TIME NOT NULL,
  purpose TEXT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(120) NULL,
  mobile VARCHAR(20) NOT NULL,
  status ENUM('Pending','Confirmed','Rescheduled','Declined','Cancelled','Completed','No-show') NOT NULL DEFAULT 'Pending',
  attendance ENUM('Arrived','Late','No-show') NULL,
  attendance_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_slot (service_id, date, time),
  INDEX idx_date_status (date, status),
  FOREIGN KEY (service_id) REFERENCES services(id)
);

-- WBS 1.1.3: record ng bawat pagbabago ng status
CREATE TABLE IF NOT EXISTS appointment_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  appointment_id INT NOT NULL,
  status ENUM('Pending','Confirmed','Rescheduled','Declined','Cancelled','Completed','No-show') NOT NULL,
  title VARCHAR(80) NOT NULL,
  remarks TEXT NULL,
  actor VARCHAR(40) NOT NULL DEFAULT 'Client',   -- 'Client' or 'Tourism Office'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_history (appointment_id),
  FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
);

-- Starter data: only inserted into an empty services table, so re-running this file is safe
INSERT INTO services (name, operating_days, open_time, close_time, capacity, active)
SELECT * FROM (
  SELECT 'Tourist information & assistance' n,'1,2,3,4,5' d,'08:00:00' o,'17:00:00' c,5 cap,1 a
  UNION ALL SELECT 'Tour guide accreditation','2,4','09:00:00','15:00:00',2,1
  UNION ALL SELECT 'Tourism establishment accreditation','1,2,3,4,5','08:00:00','17:00:00',3,1
  UNION ALL SELECT 'Event or venue inquiry','1,2,3,4,5','08:00:00','17:00:00',2,1
  UNION ALL SELECT 'Tourism data or statistics request','3','13:00:00','16:00:00',3,0
) seed WHERE NOT EXISTS (SELECT 1 FROM services);

INSERT IGNORE INTO blocked_dates (service_id, date, label)
SELECT s.id, d.date, d.label FROM services s
JOIN (SELECT '2026-12-08' date,'Holiday' label UNION SELECT '2026-12-24',NULL
      UNION SELECT '2026-12-25','Holiday' UNION SELECT '2026-12-30','Holiday'
      UNION SELECT '2026-12-31',NULL) d;


CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(40) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('Admin','Staff') NOT NULL DEFAULT 'Staff',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Survey (CSM) responses: dati nasa hiwalay na SurveyBackend, ngayon nasa iisang database na
CREATE TABLE IF NOT EXISTS survey_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  client_type VARCHAR(100) NOT NULL,
  survey_date DATE NULL,
  sex VARCHAR(20) NULL,
  age INT NULL,
  region VARCHAR(100) NULL,
  service VARCHAR(150) NOT NULL,
  cc1 TEXT NOT NULL,
  cc2 TEXT NULL,
  cc3 TEXT NULL,
  sqd0 TINYINT NOT NULL,
  sqd1 TINYINT NOT NULL,
  sqd2 TINYINT NOT NULL,
  sqd3 TINYINT NOT NULL,
  sqd4 TINYINT NOT NULL,
  sqd5 TINYINT NOT NULL,
  sqd6 TINYINT NOT NULL,
  sqd7 TINYINT NOT NULL,
  sqd8 TINYINT NOT NULL,
  suggestions VARCHAR(1000) NULL,
  response_type VARCHAR(30) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2.1.1 / 2.1.2 one-time survey links (appointment_id NULL = walk-in)
CREATE TABLE IF NOT EXISTS survey_links (
  id INT AUTO_INCREMENT PRIMARY KEY,
  token VARCHAR(64) NOT NULL UNIQUE,
  appointment_id INT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_survey_appointment (appointment_id),
  FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
);

-- Rate limiting for login, survey gate, tracking and booking (works on serverless)
CREATE TABLE IF NOT EXISTS rate_limits (
  k VARCHAR(120) NOT NULL PRIMARY KEY,
  hits INT NOT NULL DEFAULT 0,
  reset_at DATETIME NOT NULL,
  INDEX idx_rate_reset (reset_at)
);

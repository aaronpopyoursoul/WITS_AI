INSERT INTO APPLIANCE.SEC_ROLES (id, name) VALUES (1, 'ROLE_ADMIN'), (2, 'ROLE_DEPT_HEAD'), (3, 'ROLE_USER');

INSERT INTO APPLIANCE.SEC_USERS (id, username, password, enabled) VALUES
(1, 'admin', '{bcrypt}$2a$10$2O.YxKWnilNV3msvIPu2te5e0Eh1jcd7MDVgQJK9zrCR6U2Z.w9pq', true),
(2, 'head', '{bcrypt}$2a$10$2O.YxKWnilNV3msvIPu2te5e0Eh1jcd7MDVgQJK9zrCR6U2Z.w9pq', true),
(3, 'user', '{bcrypt}$2a$10$2O.YxKWnilNV3msvIPu2te5e0Eh1jcd7MDVgQJK9zrCR6U2Z.w9pq', true);

INSERT INTO APPLIANCE.SEC_USERS_ROLES (user_id, role_id) VALUES (1, 1), (1, 2), (1, 3);
INSERT INTO APPLIANCE.SEC_USERS_ROLES (user_id, role_id) VALUES (2, 2), (2, 3);
INSERT INTO APPLIANCE.SEC_USERS_ROLES (user_id, role_id) VALUES (3, 3);

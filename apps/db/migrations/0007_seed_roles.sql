-- Requester, manager,
-- director,
-- admin

insert into tbl_pr_roles (name)
values ('requester'), ('manager'), ('director'), ('admin');

insert into tbl_pr_permissions (name, text_key)
values
    ('Create and submit purchase requests', 'create_request'),
    ('See requests from every department', 'view_all'),
    ('Approve as manager (level 1)', 'approve_l1'),
    ('Approve as director (level 2, above the limit)', 'approve_l2'),
    ('Retry failed ERP syncs', 'retry_erp'),
    ('Change approval rules and ERP settings', 'settings'),
    ('Add, edit and deactivate users', 'manage_users'),
    ('Edit roles and permissions', 'manage_roles');

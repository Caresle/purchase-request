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

insert into tbl_pr_permission_roles (permission_id, role_id)
select p.permission_id, r.role_id
from (values
    ('requester', 'create_request'),
    ('manager', 'create_request'),
    ('manager', 'view_all'),
    ('manager', 'approve_l1'),
    ('director', 'view_all'),
    ('director', 'approve_l2'),
    ('admin', 'view_all'),
    ('admin', 'retry_erp'),
    ('admin', 'settings'),
    ('admin', 'manage_users'),
    ('admin', 'manage_roles')
) as v (role_name, text_key)
join tbl_pr_roles r on r.name = v.role_name
join tbl_pr_permissions p on p.text_key = v.text_key;

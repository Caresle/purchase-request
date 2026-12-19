create table tbl_pr_roles (
    role_id int identity(1, 1) primary key,
    name varchar(255) not null,
    is_active bool default true
);

create table tbl_pr_users (
    user_id int identity(1, 1) primary key,
    username varchar(255) not null,
    password text not null,
    email varchar(255) not null unique,
    role_id int not null,
    is_active bool default true,

    constraint FK_Users_Roles
        foreign key (role_id)
        references tbl_pr_roles(role_id)
);

create table tbl_pr_permissions (
    permission_id int identity(1, 1) primary key,
    name varchar(255) not null,
    text_key varchar(255) not null unique
);

create table tbl_pr_permission_roles (
    permission_role_id int identity(1, 1) primary key,
    permission_id int not null,
    role_id int not null,

    constraint FK_PermissionRole_Permission
        foreign key (permission_id)
        references tbl_pr_permissions(permission_id),

    constraint FK_PermissionRole_Role
        foreign key (role_id)
        references tbl_pr_roles(role_id)
);

create table tbl_pr_departments (
    department_id int identity(1, 1) primary key,
    name varchar(255) not null,
    is_active bool default true
);

create table tbl_pr_vendor (
    vendor_id int identity(1, 1) primary key,
    name varchar(255) not null,
    is_active bool default true
);

create table tbl_pr_requests (
    request_id int identity(1, 1) primary key,
    name varchar(255) not null,
    department_id int,
    vendor_id int,
    description text,
    status varchar(255) not null default 'draft',
    user_id int not null,
    created_at timestamp default current_timestamp,
    updated_at timestamp,

    constraint FK_Requests_Departments
        foreign key (department_id)
        references tbl_pr_departments(department_id),

    constraint FK_Requests_Vendor
        foreign key (vendor_id)
        references tbl_pr_vendor(vendor_id),

    constraint FK_Requests_User
        foreign key (user_id)
        references tbl_pr_users(user_id)
);

create table tbl_pr_request_det (
    request_det_id int identity(1, 1) primary key,
    request_id int not null,
    item_name varchar(255) not null,
    qty int not null,
    unit_price float not null default 0,

    constraint FK_RequestsDet_Request
        foreign key (request_id)
        references tbl_pr_requests(request_id)
);

create table tbl_pr_translog (
    translog_id int identity(1, 1) primary key,
    request_id int not null,
    name varchar(255) not null,
    department_id int,
    vendor_id int,
    description text,
    status varchar(255) not null default 'draft',
    user_id int not null,
    username varchar(255) not null,
    created_at timestamp default current_timestamp
);

create table tbl_pr_translog_det (
    translog_det_id int identity(1,1) primary key,
    translog_id int,
    request_id int not null,
    item_name varchar(255) not null,
    qty int not null,
    unit_price float not null default 0,
    created_at timestamp default current_timestamp
);

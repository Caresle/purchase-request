create or alter view v_pr_permissions as
with ds_roles as (
	select * from tbl_pr_roles
	where is_active <> 0
), permissions as (
	select
		p.*,
		pr.permission_role_id,
		pr.role_id
	from tbl_pr_permissions p
	left join tbl_pr_permission_roles pr on pr.permission_id = p.permission_id
)
select
	r.*,
	(
		select * from permissions p
		where p.role_id  = r.role_id
		for json path
	) permissions
FROM  ds_roles r
;

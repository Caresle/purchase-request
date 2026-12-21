create or alter view v_pr_users as
	with users as (
		select
			u.*,
			r.name role_name
		from tbl_pr_users u
		join tbl_pr_roles r on r.role_id = u.role_id
	), permissions as (
		select
			r.role_id,
			r.name,
			(
				select
					p.*
				from tbl_pr_permissions p
				left join tbl_pr_permission_roles pr on pr.permission_id = p.permission_id
				where pr.role_id = r.role_id
				for json path
			) permissions
		from tbl_pr_roles r
	)
	select
		u.*,
		p.permissions
	from users u
	join permissions p on p.role_id = u.role_id;

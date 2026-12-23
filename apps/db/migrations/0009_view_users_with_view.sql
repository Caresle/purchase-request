create or alter view v_pr_users as
	with users as (
		select
			u.*,
			r.name role_name
		from tbl_pr_users u
		join tbl_pr_roles r on r.role_id = u.role_id
	)
	select
		u.*,
		p.permissions
	from users u
	join v_pr_permissions p on p.role_id = u.role_id;

create or alter view v_pr_request as
	with requests as (
		select
			r.*,
			u.username,
			u.email,
			d.name department,
			v.name vendor
		from tbl_pr_requests r
		left join tbl_pr_users u on u.user_id = r.user_id
		left join tbl_pr_vendor v on v.vendor_id = r.vendor_id
		left join tbl_pr_departments d on d.department_id = r.department_id
		where
			YEAR(created_at) = YEAR(GETDATE())
			or status = 'draft'
	), details as (
		select
			r.request_id,
			(
				select
					d.*
				from tbl_pr_request_det d
				where d.request_id = r.request_id
				for json path
			) details
		from requests r
	)
	select
		r.*,
		d.details
	from requests r
	left join details d on d.request_id = r.request_id;

-- Trigger for mergin the values of the request table (with details)
-- into the tbl_pr_translog and tbl_pr_translog_det


-- Saves a snapshot each time the status changes, from submitted onwards (drafts are not logged)
create or alter trigger trg_pr_requests_translog
on tbl_pr_requests
after update
as
begin
	set nocount on;

	declare @logged table (translog_id int, request_id int);

	-- Joined to the table because "inserted" cannot read text columns (description)
	insert into tbl_pr_translog
		(request_id, name, department_id, vendor_id, description, status, user_id, username, needed_by, is_deleted)
	output inserted.translog_id, inserted.request_id into @logged
	select
		r.request_id,
		r.name,
		r.department_id,
		r.vendor_id,
		r.description,
		r.status,
		r.user_id,
		u.username,
		r.needed_by,
		0
	from inserted i
	join deleted d on d.request_id = i.request_id
	join tbl_pr_requests r on r.request_id = i.request_id
	join tbl_pr_users u on u.user_id = r.user_id
	where i.status <> d.status
		and i.status <> 'draft';

	insert into tbl_pr_translog_det (translog_id, request_id, item_name, qty, unit_price)
	select
		l.translog_id,
		rd.request_id,
		rd.item_name,
		rd.qty,
		rd.unit_price
	from @logged l
	join tbl_pr_request_det rd on rd.request_id = l.request_id;
end;
go

-- Marks the history of a request as deleted when the request is deleted
create or alter trigger trg_pr_requests_deleted
on tbl_pr_requests
after delete
as
begin
	set nocount on;

	update t
	set t.is_deleted = 1
	from tbl_pr_translog t
	join deleted d on d.request_id = t.request_id;
end;
go

-- Changes the status of a request, if the user is allowed to do it.
-- Same rules as apps/frontend/src/domain/workflow.ts
-- Returns the final status: approving as manager over the limit gives 'director'.
-- Errors: 50403 not allowed, 50404 request not found, 50409 change not valid from the current status
create or alter procedure p_pr_status_request
	@request_id int,
	@user_id int,
	@status varchar(255),
	@approval_limit float = 50000
as
begin
	set nocount on;

	declare @current varchar(255), @owner_id int, @stage varchar(255);

	select @current = status, @owner_id = user_id
	from tbl_pr_requests
	where request_id = @request_id;

	if @current is null
		throw 50404, 'Request not found', 1;

	-- Review step: on hold, it is the last one saved in the translog
	set @stage = @current;
	if @current = 'hold'
		select top 1 @stage = status
		from tbl_pr_translog
		where request_id = @request_id and status in ('submitted', 'director')
		order by translog_id desc;

	-- is_owner: 1 = only the requester, 0 = anyone but the requester, null = both
	declare @rules table (
		status varchar(255),
		stage varchar(255),
		new_status varchar(255),
		permission varchar(255),
		is_owner bit
	);

	insert into @rules (status, stage, new_status, permission, is_owner)
	values
		('draft',     'draft',     'submitted', 'create_request', 1),
		('submitted', 'submitted', 'approved',  'approve_l1',     0),
		('submitted', 'submitted', 'hold',      'approve_l1',     0),
		('submitted', 'submitted', 'rejected',  'approve_l1',     0),
		('director',  'director',  'approved',  'approve_l2',     0),
		('director',  'director',  'hold',      'approve_l2',     0),
		('director',  'director',  'rejected',  'approve_l2',     0),
		('hold',      'submitted', 'submitted', null,             1), -- requester answers
		('hold',      'submitted', 'submitted', 'approve_l1',     0), -- approver resumes
		('hold',      'submitted', 'rejected',  'approve_l1',     0),
		('hold',      'director',  'director',  null,             1),
		('hold',      'director',  'director',  'approve_l2',     0),
		('hold',      'director',  'rejected',  'approve_l2',     0),
		('failed',    'failed',    'approved',  'retry_erp',      null);

	if not exists (
		select 1 from @rules
		where status = @current and stage = @stage and new_status = @status
	)
		throw 50409, 'The request cannot change to that status', 1;

	if not exists (
		select 1
		from @rules ru
		join tbl_pr_users u on u.user_id = @user_id and u.is_active = 1
		where ru.status = @current and ru.stage = @stage and ru.new_status = @status
			and (
				ru.is_owner is null
				or (ru.is_owner = 1 and @user_id = @owner_id)
				or (ru.is_owner = 0 and @user_id <> @owner_id)
			)
			and (
				ru.permission is null
				or exists (
					select 1
					from tbl_pr_roles r
					join tbl_pr_permission_roles pr on pr.role_id = r.role_id
					join tbl_pr_permissions p on p.permission_id = pr.permission_id
					where r.role_id = u.role_id and r.is_active = 1 and p.text_key = ru.permission
				)
			)
	)
		throw 50403, 'The user does not have permission to do this change', 1;

	-- Over the limit, the manager approval sends it to the director
	if @current = 'submitted' and @status = 'approved'
		and (select sum(qty * unit_price) from tbl_pr_request_det where request_id = @request_id) > @approval_limit
		set @status = 'director';

	-- The trigger on tbl_pr_requests saves the translog
	update tbl_pr_requests
	set status = @status,
		updated_at = sysdatetime()
	where request_id = @request_id and status = @current;

	-- Someone else changed it after we read it
	if @@rowcount = 0
		throw 50409, 'The request was changed by another user', 1;

	select @request_id request_id, @status status;
end;

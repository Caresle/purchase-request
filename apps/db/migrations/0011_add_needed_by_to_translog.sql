alter table tbl_pr_translog
add needed_by datetime2;

alter table tbl_pr_translog
add is_deleted bit;

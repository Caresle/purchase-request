create or alter view v_pr_translog as
select
	t.*,
	d.item_name,
	d.qty,
	d.unit_price,
	d.translog_det_id
from tbl_pr_translog t
left join tbl_pr_translog_det d on d.translog_id = t.translog_id

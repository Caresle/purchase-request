# The view plus "history": the status changes saved in the translog, as JSON
SELECT_REQUESTS = """
            select
                r.*,
                (
                    select t.status, t.created_at
                    from tbl_pr_translog t
                    where t.request_id = r.request_id
                    order by t.translog_id
                    for json path
                ) history
            from v_pr_request r
"""

class RequestQueries:
    @staticmethod
    def get_all():
        # params: :user_id (NULL for the requests of everyone)
        return SELECT_REQUESTS + """
            where :user_id is null or r.user_id = :user_id
            order by r.request_id desc
        """

    @staticmethod
    def get_by_id():
        # params: :id, :user_id (NULL for the requests of everyone)
        return SELECT_REQUESTS + """
            where r.request_id = :id
                and (:user_id is null or r.user_id = :user_id)
        """

    @staticmethod
    def get_status():
        # params: :id
        return """
            select user_id, vendor_id, status
            from tbl_pr_requests
            where request_id = :id
        """

    @staticmethod
    def department_exists():
        # params: :id
        return """
            select 1 from tbl_pr_departments
            where is_active <> 0 and department_id = :id
        """

    @staticmethod
    def vendor_exists():
        # params: :id
        return """
            select 1 from tbl_pr_vendor
            where is_active <> 0 and vendor_id = :id
        """

    @staticmethod
    def create():
        # params: :name, :department_id, :vendor_id, :description, :needed_by, :user_id
        # Always a draft: the translog trigger only runs on updates.
        # scope_identity() because "output" is not allowed on a table with triggers.
        return """
            insert into tbl_pr_requests (name, department_id, vendor_id, description, needed_by, user_id, status)
            values (:name, :department_id, :vendor_id, :description, :needed_by, :user_id, 'draft');
            select cast(scope_identity() as int);
        """

    @staticmethod
    def update():
        # params: :id, :name, :department_id, :vendor_id, :description, :needed_by
        return """
            update tbl_pr_requests
            set name = :name,
                department_id = :department_id,
                vendor_id = :vendor_id,
                description = :description,
                needed_by = :needed_by,
                updated_at = sysdatetime()
            where request_id = :id and status = 'draft'
        """

    @staticmethod
    def delete():
        # params: :id
        return """
            delete from tbl_pr_requests
            where request_id = :id and status = 'draft'
        """

    @staticmethod
    def create_detail():
        # params: :request_id, :item_name, :qty, :unit_price
        return """
            insert into tbl_pr_request_det (request_id, item_name, qty, unit_price)
            values (:request_id, :item_name, :qty, :unit_price)
        """

    @staticmethod
    def delete_details():
        # params: :id
        return """
            delete from tbl_pr_request_det
            where request_id = :id
        """

    @staticmethod
    def count_details():
        # params: :id
        return """
            select
                count(*) total,
                count(case when qty > 0 and unit_price > 0 then 1 end) valid
            from tbl_pr_request_det
            where request_id = :id
        """

    @staticmethod
    def update_status():
        # params: :id, :user_id, :status
        return """
            exec p_pr_status_request
                @request_id = :id,
                @user_id = :user_id,
                @status = :status
        """

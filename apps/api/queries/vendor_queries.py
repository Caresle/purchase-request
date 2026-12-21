class VendorQueries:
    @staticmethod
    def get_all():
        return """
            select * from tbl_pr_vendor
            where is_active <> 0
        """

    @staticmethod
    def get_by_id():
        return """
            select * from tbl_pr_vendor
            where is_active <> 0 and vendor_id = :id
        """

class DepartmentQueries:
    @staticmethod
    def get_all():
        return """
            SELECT * FROM tbl_pr_departments
            where is_active <> 0
        """

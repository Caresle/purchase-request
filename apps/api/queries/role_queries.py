class RoleQueries:
    @staticmethod
    def get_all():
        # params: none (the view only has active roles)
        return """
            select * from v_pr_permissions
            order by role_id
        """

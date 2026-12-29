class UserQueries:
    @staticmethod
    def get_all():
        # params: none
        return """
            select
                *
            from v_pr_users
            where is_active <> 0;
        """

    @staticmethod
    def get_by_id():
        # params: :id
        return """
            select
                *
            from v_pr_users
            where is_active <> 0 and user_id = :id;
        """

    @staticmethod
    def get_by_email():
        # params: :email
        return """
            select
                *
            from v_pr_users
            where is_active <> 0 and email = :email;
        """

    @staticmethod
    def role_exists():
        # params: :role_id (try_cast gives NULL, so no match, when it is not a number)
        return """
            select 1
            from tbl_pr_roles
            where is_active <> 0 and role_id = try_cast(:role_id as int)
        """

    @staticmethod
    def create():
        # params: :username, :password (already hashed), :email, :role_id
        return """
            insert into tbl_pr_users (username, password, email, role_id)
            values (:username, :password, :email, :role_id)
        """

    @staticmethod
    def update():
        # params: :id, :username, :password (already hashed, or NULL when not sent), :email, :role_id
        return """
            update tbl_pr_users
            set username = :username,
                password = coalesce(:password, password),
                email = :email,
                role_id = :role_id
            where user_id = :id
        """

    @staticmethod
    def delete():
        # params: :id
        return """
            update tbl_pr_users
            set is_active = 0
            where user_id = :id
        """

    @staticmethod
    def email_exists():
        # params: :email (inactive users too, the email is unique for all of them)
        return """
            select 1 from tbl_pr_users
            where email = :email
        """

    @staticmethod
    def create_admin():
        # params: :username, :password (already hashed), :email
        return """
            insert into tbl_pr_users (username, password, email, role_id)
            select :username, :password, :email, role_id
            from tbl_pr_roles
            where name = 'admin'
        """

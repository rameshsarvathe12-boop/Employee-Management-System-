"""
ems_project package initialization.

Enables PyMySQL as a drop-in replacement for MySQLdb when mysqlclient
is not installed, so Django can connect seamlessly to MySQL on Windows,
macOS, and Linux.
"""
try:
    import pymysql

    pymysql.install_as_MySQLdb()
except ImportError:
    # PyMySQL is only required when USE_MYSQL=true without mysqlclient.
    pass

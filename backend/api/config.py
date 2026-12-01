from pydantic import BaseModel
from pydantic_settings import BaseSettings, SettingsConfigDict


class PostgresSettings(BaseModel):
    host: str
    port: int
    user: str
    password: str
    db: str

    def get_connection_string(self) -> str:
        return f"postgresql+psycopg://{self.user}:{self.password}@{self.host}:{self.port}/{self.db}"


class KeycloakSettings(BaseModel):
    server_url: str
    realm_name: str
    client_id: str
    client_secret: str


class SeaweedFSSettings(BaseModel):
    master_url: str = "http://seaweedfs-master:9333"
    filer_url: str = "http://seaweedfs-filer:8888"


class WikiSettings(BaseModel):
    sync_interval_hours: float = 12
    repo_url: str = "https://github.com/markuss23/praktik-ai.wiki.git"
    local_path: str = "../wiki_data"
    # Kolik dotazů smí nepřihlášený návštěvník položit
    anon_question_limit: int = 3
    anon_window_hours: float = 24
    # Klíč pro HMAC IP adres; prázdný = použije se KEYCLOAK__CLIENT_SECRET
    anon_ip_salt: str = ""


class SMTPSettings(BaseModel):
    host: str = "localhost"
    port: int = 587
    username: str | None = None
    password: str | None = None
    use_tls: bool = True  # STARTTLS (typicky port 587)
    use_ssl: bool = False  # přímé SSL spojení (typicky port 465)
    sender: str = "noreply@praktik-ai.cz"
    # Bez nastaveného SMTP serveru se e-maily neodesílají, jen se zalogují jako skipped
    enabled: bool = False
    frontend_url: str = "http://localhost:3000"


class Settings(BaseSettings):
    postgres: PostgresSettings
    keycloak: KeycloakSettings
    seaweedfs: SeaweedFSSettings = SeaweedFSSettings()
    wiki: WikiSettings = WikiSettings()
    log_level: str = "INFO"
    # Denní limit AI tokenů (input + output) pro roli user; 0 = vypnuto (jen se sbírá)
    ai_daily_token_limit: int = 0
    # Počet proxy před API, které přidávají položku do X-Forwarded-For
    trusted_proxy_hops: int = 1
    smtp: SMTPSettings = SMTPSettings()

    model_config = SettingsConfigDict(
        env_nested_delimiter="__",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()

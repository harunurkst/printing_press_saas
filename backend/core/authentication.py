from rest_framework.authentication import SessionAuthentication as DRFSessionAuthentication


class SessionAuthentication(DRFSessionAuthentication):
    """Session auth that answers 401 (not 403) when nobody is signed in.

    DRF only sends 401 if the authenticator names a WWW-Authenticate scheme. A non-Basic
    scheme never triggers a browser login popup, and lets the SPA tell "please sign in"
    (401) apart from "your role can't do this" (403).
    """

    def authenticate_header(self, request) -> str:
        return 'Session realm="api"'

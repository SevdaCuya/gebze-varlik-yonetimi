package tr.gov.gebze.varlik.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Kurumsal Kimlik Sağlayıcı (Active Directory / LDAP SSO & MFA) entegrasyon profili.
 * Canlı belediye ağına geçildiğinde {@code application-prod.yml} ve
 * {@code SPRING_PROFILES_ACTIVE=prod,prod-ldap} üzerinden LDAPS (636) ve MFA parametreleri etkinleştirilir.
 */
@Configuration
@ConfigurationProperties(prefix = "app.security.sso")
public class LdapSsoConfig {

    private boolean enabled = false;
    private String provider = "ACTIVE_DIRECTORY_LDAPS";
    private String ldapUrl = "ldaps://ad.gebze.bel.tr:636";
    private String baseDn = "DC=gebze,DC=bel,DC=tr";
    private String oidcIssuerUri = "";
    private boolean mfaRequiredForAdmins = true;

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getLdapUrl() { return ldapUrl; }
    public void setLdapUrl(String ldapUrl) { this.ldapUrl = ldapUrl; }
    public String getBaseDn() { return baseDn; }
    public void setBaseDn(String baseDn) { this.baseDn = baseDn; }
    public String getOidcIssuerUri() { return oidcIssuerUri; }
    public void setOidcIssuerUri(String oidcIssuerUri) { this.oidcIssuerUri = oidcIssuerUri; }
    public boolean isMfaRequiredForAdmins() { return mfaRequiredForAdmins; }
    public void setMfaRequiredForAdmins(boolean mfaRequiredForAdmins) { this.mfaRequiredForAdmins = mfaRequiredForAdmins; }
}

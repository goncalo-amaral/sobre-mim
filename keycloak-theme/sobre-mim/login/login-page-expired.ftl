<#-- Página expirada. Base: login-page-expired.ftl 26.8.3 (mesmos ids dos links). -->
<#import "template.ftl" as layout>
<@layout.registrationLayout; section>
    <#if section = "header">
        ${msg("pageExpiredTitle")}
    <#elseif section = "form">
        <p id="instruction1" class="sm-text">${msg("smPageExpiredText")}</p>
        <div class="${properties.kcFormButtonsClass!}">
            <a id="loginContinueLink" class="sm-btn sm-btn--primary sm-btn--block sm-btn--large" href="${url.loginAction}">${msg("smPageExpiredContinue")}</a>
            <a id="loginRestartLink" class="sm-btn sm-btn--default sm-btn--block sm-btn--large" href="${url.loginRestartFlowUrl}">${msg("smPageExpiredRestart")}</a>
        </div>
    </#if>
</@layout.registrationLayout>

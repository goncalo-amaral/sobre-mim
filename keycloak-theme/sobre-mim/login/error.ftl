<#-- Página de erro. Base: error.ftl 26.8.3. -->
<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false; section>
    <#if section = "header">
        ${kcSanitize(msg("errorTitle"))?no_esc}
    <#elseif section = "form">
        <div id="kc-error-message">
            <div class="sm-alert sm-alert--error" role="alert">
                <span class="sm-alert__text">${kcSanitize(message.summary)?no_esc}</span>
            </div>
            <#if traceId??>
                <p class="sm-help" id="traceId">${msg("traceIdSupportMessage", traceId)}</p>
            </#if>
            <#if skipLink??>
            <#else>
                <#if client?? && client.baseUrl?has_content>
                    <a id="backToApplication" class="sm-btn sm-btn--default sm-btn--block sm-btn--large" href="${client.baseUrl}">${msg("backToApplication")}</a>
                </#if>
            </#if>
        </div>
    </#if>
</@layout.registrationLayout>

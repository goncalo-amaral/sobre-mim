<#-- Mensagens informativas. Base: info.ftl 26.8.3. -->
<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false; section>
    <#if section = "header">
        <#if messageHeader??>
            ${kcSanitize(msg("${messageHeader}"))?no_esc}
        <#else>
            ${message.summary}
        </#if>
    <#elseif section = "form">
    <div id="kc-info-message">
        <p class="sm-text">${message.summary}<#if requiredActions??><#list requiredActions>: <b><#items as reqActionItem>${kcSanitize(msg("requiredAction.${reqActionItem}"))?no_esc}<#sep>, </#items></b></#list><#else></#if></p>
        <#if skipLink??>
        <#else>
            <#if pageRedirectUri?has_content>
                <a class="sm-btn sm-btn--primary sm-btn--block sm-btn--large" href="${pageRedirectUri}">${msg("backToApplication")}</a>
            <#elseif actionUri?has_content>
                <a class="sm-btn sm-btn--primary sm-btn--block sm-btn--large" href="${actionUri}">${msg("proceedWithAction")}</a>
            <#elseif (client.baseUrl)?has_content>
                <a class="sm-btn sm-btn--primary sm-btn--block sm-btn--large" href="${client.baseUrl}">${msg("backToApplication")}</a>
            </#if>
        </#if>
    </div>
    </#if>
</@layout.registrationLayout>

angular.module("umbraco.resources").factory("cacheResources", function ($http) {
    const baseAuthApiUrl = "/umbraco/backoffice/api/CacheWarmer/";
    function clearCache() {
        return $http.post(`${baseAuthApiUrl}clear-cache`, null, { timeout: 360 * 1000 });
    }

    function refreshCache() {
        return $http.post(`${baseAuthApiUrl}refresh-cache`, null, { timeout: 360 * 1000 });
    }

    function getLatestTask() {
        return $http.get(`${baseAuthApiUrl}last-task`, { timeout: 360 * 1000 });
    }

    function getStats() {
        return $http.get(`${baseAuthApiUrl}statistics`, { timeout: 360 * 1000 });
    }

    function getNotFound() {
        return $http.get(`${baseAuthApiUrl}url-not-found`, { timeout: 360 * 1000 });
    }

    return {
        clearCache,
        refreshCache,
        getLatestTask,
        getNotFound,
        getStats
    }
})
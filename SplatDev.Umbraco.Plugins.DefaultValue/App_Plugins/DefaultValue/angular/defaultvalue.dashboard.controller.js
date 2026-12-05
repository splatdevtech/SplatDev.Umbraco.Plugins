// Umbraco 13 rules dashboard: the counterpart of the Lit dashboard Umbraco 17 uses.
//
// package.manifest used to register defaultvalue.html - the property editor's view - as the
// dashboard. A dashboard has no $scope.model, so that controller threw on load ("Cannot read
// properties of undefined (reading 'config')") and Settings showed an empty tab.
angular.module("umbraco").controller("splatDev.DefaultValue.DashboardController", [
    "$scope",
    "$http",
    function ($scope, $http) {
        "use strict";
        // Umbraco 13 authenticates the backoffice cookie only under /umbraco/backoffice/.
        var api = "/umbraco/backoffice/api/defaultvalue/";

        $scope.rules = [];
        $scope.filter = "";
        $scope.loading = true;
        $scope.loadError = null;
        $scope.form = null;
        $scope.saving = false;

        function emptyForm() {
            return { id: 0, documentTypeAlias: "", propertyAlias: "", defaultValue: "", priority: 0, isEnabled: true };
        }

        function describe(err, fallback) {
            if (err && err.status) return fallback + " (HTTP " + err.status + ").";
            return fallback + ".";
        }

        $scope.load = function () {
            $scope.loading = true;
            $scope.loadError = null;
            $http.get(api + "GetRules").then(function (resp) {
                $scope.rules = resp.data || [];
            }, function (err) {
                // An empty table after a failed request reads as "no rules", which is false.
                $scope.rules = [];
                $scope.loadError = describe(err, "The rules could not be loaded");
            }).finally(function () {
                $scope.loading = false;
            });
        };

        $scope.matches = function (rule) {
            var f = ($scope.filter || "").toLowerCase();
            if (!f) return true;
            return (rule.documentTypeAlias || "").toLowerCase().indexOf(f) !== -1 ||
                (rule.propertyAlias || "").toLowerCase().indexOf(f) !== -1;
        };

        $scope.add = function () { $scope.form = emptyForm(); };
        $scope.edit = function (rule) { $scope.form = angular.copy(rule); };
        $scope.cancel = function () { $scope.form = null; };

        $scope.save = function () {
            if (!$scope.form.documentTypeAlias || !$scope.form.propertyAlias) return;
            $scope.saving = true;
            $http.post(api + "SaveRule", $scope.form).then(function () {
                $scope.form = null;
                $scope.load();
            }, function (err) {
                $scope.loadError = describe(err, "The rule could not be saved");
            }).finally(function () {
                $scope.saving = false;
            });
        };

        $scope.remove = function (rule) {
            if (!confirm("Delete the default for " + rule.documentTypeAlias + "." + rule.propertyAlias + "?")) return;
            $http.delete(api + "DeleteRule?id=" + encodeURIComponent(rule.id)).then($scope.load, function (err) {
                $scope.loadError = describe(err, "The rule could not be deleted");
            });
        };

        $scope.load();
    }
]);

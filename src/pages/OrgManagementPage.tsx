import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import OrgManagement from "../components/OrgManagement";
import { collection, getDocs, doc, updateDoc, arrayUnion, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import toast from "react-hot-toast";
import { SUPER_ADMIN_EMAILS } from "../constants";
import { performSmartBack } from "../utils/navigation";

const OrgManagementPage: React.FC = () => {
  const { user, orgId, createOrganization, joinOrganization, removeVisitedOrg, logout, visitedOrgs } = useAuth();
  const navigate = useNavigate();
  const [allOrgs, setAllOrgs] = useState<{ [key: string]: string }>({});
  const [hiddenOrgs, setHiddenOrgs] = useState<Set<string>>(new Set());
  
  const isSuperAdmin = user?.email && SUPER_ADMIN_EMAILS.includes(user.email);

  useEffect(() => {
    if (isSuperAdmin && db) {
      const fetchAllOrgs = async () => {
        try {
          const orgsSnapshot = await getDocs(collection(db, "organizations"));
          const orgsData: { [key: string]: string } = {};
          orgsSnapshot.docs.forEach(doc => {
            orgsData[doc.id] = doc.data().name || "অজানা প্রতিষ্ঠান";
          });
          setAllOrgs(orgsData);
          if (orgsSnapshot.empty) {
            console.log("No organizations found in the database.");
          }
        } catch (error: any) {
          console.error("Error fetching all orgs:", error);
          toast.error("প্রতিষ্ঠান তালিকা লোড করতে ব্যর্থ হয়েছে: " + (error.message || "অজানা ত্রুটি"));
        }
      };
      fetchAllOrgs();
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (isSuperAdmin && user && db) {
      const fetchHiddenOrgs = async () => {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists() && userDoc.data().hiddenOrgs) {
            setHiddenOrgs(new Set(userDoc.data().hiddenOrgs));
          }
        } catch (error) {
          console.error("Error fetching hidden orgs:", error);
        }
      };
      fetchHiddenOrgs();
    }
  }, [isSuperAdmin, user]);

  const handleSuccess = () => {
    navigate("/");
  };

  const handleRemoveVisitedOrg = async (id: string) => {
    if (visitedOrgs[id]) {
      await removeVisitedOrg(id);
    }
    
    if (isSuperAdmin) {
      // Hide it from the allOrgs view persistently
      setHiddenOrgs(prev => new Set(prev).add(id));
      
      if (user && db) {
        try {
          await updateDoc(doc(db, "users", user.uid), {
            hiddenOrgs: arrayUnion(id)
          });
        } catch (e) {
          console.error("Failed to update hiddenOrgs in Firestore", e);
        }
      }
    }
  };

  const displayOrgs = isSuperAdmin 
    ? Object.fromEntries(Object.entries({ ...visitedOrgs, ...allOrgs }).filter(([id]) => !hiddenOrgs.has(id)))
    : visitedOrgs;

  return (
    <OrgManagement
      onCreateOrg={createOrganization}
      onJoinOrg={joinOrganization}
      onRemoveVisitedOrg={handleRemoveVisitedOrg}
      onLogout={logout}
      visitedOrgs={displayOrgs}
      onSuccess={handleSuccess}
      onBack={orgId ? () => performSmartBack(navigate, "/org-management") : undefined}
    />
  );

};

export default OrgManagementPage;
